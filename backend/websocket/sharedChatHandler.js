const jwt = require('jsonwebtoken');
const { z } = require('zod');
const config = require('../config/env');
const prisma = require('../config/prisma');
const conversationRepository = require('../repositories/conversationRepository');
const messageRepository = require('../repositories/messageRepository');
const { logResearchEvent } = require('../experiment/researchLogger');

const sendMessageSchema = z.object({
  client_message_id: z.string().uuid(),
  conversation_id: z.string().uuid(),
  content: z.string().trim().min(1).max(4000),
  client_sent_at: z.string().datetime().optional(),
  device_id: z.string().min(1).max(120).optional(),
});

const receivedSchema = z.object({
  conversation_id: z.string().uuid(),
  message_id: z.string().uuid().optional(),
  client_message_id: z.string().uuid().optional(),
  sequence_number: z.number().int().positive(),
  device_id: z.string().min(1).max(120).optional(),
  client_received_at: z.string().datetime().optional(),
});

const reconnectedSchema = z.object({
  conversation_id: z.string().uuid(),
  last_sequence: z.number().int().nonnegative().optional().default(0),
  device_id: z.string().min(1).max(120).optional(),
});

function formatMessagePayload(msg) {
  return {
    id: msg.id,
    client_message_id: msg.clientMessageId,
    conversation_id: msg.conversationId,
    sequence_number: msg.sequenceNumber,
    sender_id: msg.senderId,
    recipient_id: msg.recipientId,
    content: msg.content,
    client_sent_at: msg.clientSentAt,
    server_received_at: msg.serverReceivedAt,
    client_received_at: msg.clientReceivedAt,
    delivery_status: msg.deliveryStatus,
    receipts: (msg.receipts || []).map((r) => ({
      id: r.id,
      recipient_id: r.recipientId,
      device_id: r.deviceId,
      delivery_method: r.deliveryMethod,
      delivered_at: r.deliveredAt,
      received_at: r.receivedAt,
    })),
  };
}

async function verifyTokenAndUser(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') {
    throw new Error('Token autentikasi tidak ditemukan.');
  }
  const cleanToken = rawToken.startsWith('Bearer ') ? rawToken.slice(7).trim() : rawToken.trim();
  const payload = jwt.verify(cleanToken, config.jwtAccessSecret);
  if (payload.type !== 'access' || !payload.sub) {
    throw new Error('Tipe token tidak valid.');
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, name: true, email: true, role: true, isActive: true },
  });

  if (!user || !user.isActive) {
    throw new Error('Pengguna tidak ditemukan atau tidak aktif.');
  }

  return user;
}

function registerNamespaceHandlers(namespace, expectedMode) {
  // Optional handshake authentication middleware
  namespace.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const deviceId = socket.handshake.auth?.device_id || socket.handshake.auth?.deviceId || `dev-${socket.id}`;
      socket.data.deviceId = String(deviceId);

      if (token) {
        const user = await verifyTokenAndUser(token);
        socket.data.user = user;
        socket.data.authenticated = true;
      } else {
        socket.data.authenticated = false;
      }
      socket.data.joinedConversations = new Map();
      next();
    } catch (err) {
      next(new Error(err.message || 'Autentikasi WebSocket gagal.'));
    }
  });

  namespace.on('connection', (socket) => {
    const emitError = (code, message, details = null, ack) => {
      const errPayload = {
        code,
        message,
        details,
        chat_mode: expectedMode,
        timestamp: new Date().toISOString(),
      };
      socket.emit('connection:error', errPayload);
      if (typeof ack === 'function') {
        ack({ ok: false, error: errPayload });
      }
    };

    const ensureAuthenticated = (ack) => {
      if (!socket.data.authenticated || !socket.data.user) {
        emitError('UNAUTHORIZED', 'Socket belum terautentikasi. Kirim connection:authenticate.', null, ack);
        return false;
      }
      return true;
    };

    const validateConversationAndMode = async (conversationId, ack) => {
      const conversation = await conversationRepository.findById(conversationId);
      if (!conversation) {
        emitError('CONVERSATION_NOT_FOUND', 'Percakapan tidak ditemukan.', { conversationId }, ack);
        return null;
      }

      const user = socket.data.user;
      const isMember =
        user.role === 'admin' ||
        conversation.doctorId === user.id ||
        conversation.patientId === user.id;

      if (!isMember) {
        emitError('FORBIDDEN', 'Anda bukan anggota percakapan ini.', { conversationId }, ack);
        return null;
      }

      if (conversation.chatMode !== expectedMode) {
        emitError(
          'MODE_MISMATCH',
          `Percakapan ini dikonfigurasi untuk mode '${conversation.chatMode}', tidak dapat diakses melalui namespace '${expectedMode}'.`,
          { expectedMode, conversationMode: conversation.chatMode },
          ack
        );
        return null;
      }

      return conversation;
    };

    // If handshake already authenticated, immediately notify client
    if (socket.data.authenticated && socket.data.user) {
      socket.emit('connection:authenticated', {
        user_id: socket.data.user.id,
        role: socket.data.user.role,
        name: socket.data.user.name,
        device_id: socket.data.deviceId,
        chat_mode: expectedMode,
        namespace: expectedMode === 'hybrid' ? '/hybrid' : '/ws-only',
        authenticated_at: new Date().toISOString(),
      });
    }

    // Event: connection:authenticate
    socket.on('connection:authenticate', async (payload = {}, ack) => {
      try {
        const token = payload.token || socket.handshake.auth?.token;
        const user = await verifyTokenAndUser(token);
        socket.data.user = user;
        socket.data.authenticated = true;
        if (payload.device_id) {
          socket.data.deviceId = String(payload.device_id);
        }

        if (payload.conversation_id) {
          const conv = await validateConversationAndMode(payload.conversation_id, ack);
          if (!conv) return;
          socket.join(`conv:${conv.id}`);
          socket.data.joinedConversations.set(conv.id, conv);
        }

        const authResponse = {
          user_id: user.id,
          role: user.role,
          name: user.name,
          device_id: socket.data.deviceId,
          chat_mode: expectedMode,
          namespace: expectedMode === 'hybrid' ? '/hybrid' : '/ws-only',
          authenticated_at: new Date().toISOString(),
        };

        socket.emit('connection:authenticated', authResponse);
        if (typeof ack === 'function') ack({ ok: true, data: authResponse });
      } catch (err) {
        emitError('AUTH_FAILED', err.message || 'Autentikasi gagal.', null, ack);
      }
    });

    // Event: connection:ping -> connection:pong
    socket.on('connection:ping', (payload = {}, ack) => {
      const pongPayload = {
        client_timestamp: payload.client_timestamp || null,
        server_timestamp: new Date().toISOString(),
        chat_mode: expectedMode,
      };
      socket.emit('connection:pong', pongPayload);
      if (typeof ack === 'function') ack({ ok: true, data: pongPayload });
    });

    // Event: typing:start / typing:stop
    socket.on('typing:start', (payload = {}) => {
      if (!socket.data.authenticated || !payload.conversation_id) return;
      socket.to(`conv:${payload.conversation_id}`).emit('typing:update', {
        conversation_id: payload.conversation_id,
        user_id: socket.data.user.id,
        is_typing: true,
      });
    });

    socket.on('typing:stop', (payload = {}) => {
      if (!socket.data.authenticated || !payload.conversation_id) return;
      socket.to(`conv:${payload.conversation_id}`).emit('typing:update', {
        conversation_id: payload.conversation_id,
        user_id: socket.data.user.id,
        is_typing: false,
      });
    });

    // Event: message:read
    socket.on('message:read', (payload = {}) => {
      if (!socket.data.authenticated || !payload.conversation_id || !payload.client_message_id) return;
      namespace.to(`conv:${payload.conversation_id}`).emit('message:read', {
        conversation_id: payload.conversation_id,
        client_message_id: payload.client_message_id,
        reader_id: socket.data.user.id,
        read_at: new Date().toISOString(),
      });
    });

    // Event: connection:reconnected (also used to join conversation room cleanly)
    socket.on('connection:reconnected', async (payload = {}, ack) => {
      if (!ensureAuthenticated(ack)) return;

      const parsed = reconnectedSchema.safeParse(payload);
      if (!parsed.success) {
        return emitError('VALIDATION_ERROR', 'Payload connection:reconnected tidak valid.', parsed.error.issues, ack);
      }

      const { conversation_id: conversationId, last_sequence: lastSequence, device_id: reqDeviceId } = parsed.data;
      const deviceId = reqDeviceId || socket.data.deviceId;
      socket.data.deviceId = deviceId;

      const conv = await validateConversationAndMode(conversationId, ack);
      if (!conv) return;

      socket.join(`conv:${conv.id}`);
      socket.data.joinedConversations.set(conv.id, conv);

      if (payload.is_reconnect !== false && lastSequence >= 0) {
        await logResearchEvent({
          experimentId: conv.experimentId,
          conversationId: conv.id,
          actorId: socket.data.user.id,
          chatMode: conv.chatMode,
          eventType: 'connection_reconnected',
          metadata: {
            deviceId,
            lastSequence,
            serverLastSequence: conv.lastSequence,
            isInitialJoin: Boolean(payload.is_initial_join),
            restSyncExpected: conv.chatMode === 'hybrid',
          },
        });
      }

      const responsePayload = {
        conversation_id: conv.id,
        chat_mode: conv.chatMode,
        last_sequence_client: lastSequence,
        server_last_sequence: conv.lastSequence,
        requires_rest_sync: conv.chatMode === 'hybrid' && conv.lastSequence > lastSequence,
        reconnected_at: new Date().toISOString(),
      };

      socket.emit('connection:reconnected', responsePayload);
      if (typeof ack === 'function') ack({ ok: true, data: responsePayload });
    });

    // Event: message:send
    socket.on('message:send', async (payload = {}, ack) => {
      if (!ensureAuthenticated(ack)) return;

      const parsed = sendMessageSchema.safeParse(payload);
      if (!parsed.success) {
        return emitError('VALIDATION_ERROR', 'Payload message:send tidak valid.', parsed.error.issues, ack);
      }

      const {
        client_message_id: clientMessageId,
        conversation_id: conversationId,
        content,
        client_sent_at: clientSentAtRaw,
        device_id: reqDeviceId,
      } = parsed.data;

      const deviceId = reqDeviceId || socket.data.deviceId;
      const conv = await validateConversationAndMode(conversationId, ack);
      if (!conv) return;

      const user = socket.data.user;
      if (user.role === 'admin') {
        return emitError('FORBIDDEN', 'Admin tidak mengirim pesan konsultasi dokter-pasien.', null, ack);
      }

      const recipientId = user.id === conv.doctorId ? conv.patientId : conv.doctorId;
      const clientSentAt = clientSentAtRaw ? new Date(clientSentAtRaw) : new Date();
      const serverReceivedAt = new Date();

      socket.join(`conv:${conv.id}`);
      socket.data.joinedConversations.set(conv.id, conv);

      await logResearchEvent({
        experimentId: conv.experimentId,
        conversationId: conv.id,
        messageId: clientMessageId,
        actorId: user.id,
        chatMode: conv.chatMode,
        eventType: 'message_sent',
        eventTimestamp: clientSentAt,
        metadata: { deviceId, contentLength: content.length },
      });

      await logResearchEvent({
        experimentId: conv.experimentId,
        conversationId: conv.id,
        messageId: clientMessageId,
        actorId: user.id,
        chatMode: conv.chatMode,
        eventType: 'message_server_received',
        eventTimestamp: serverReceivedAt,
        metadata: { deviceId },
      });

      // Persist to PostgreSQL BEFORE sending stored ACK
      const { message, isDuplicate } = await messageRepository.storeMessageIdempotent({
        clientMessageId,
        conversationId: conv.id,
        senderId: user.id,
        recipientId,
        content,
        clientSentAt,
      });

      await logResearchEvent({
        experimentId: conv.experimentId,
        conversationId: conv.id,
        messageId: message.clientMessageId,
        sequenceNumber: message.sequenceNumber,
        actorId: user.id,
        chatMode: conv.chatMode,
        eventType: 'message_stored',
        metadata: {
          deviceId,
          duplicateDetected: isDuplicate,
          dbMessageId: message.id,
        },
      });

      const ackPayload = {
        status: 'stored',
        duplicate: isDuplicate,
        id: message.id,
        client_message_id: message.clientMessageId,
        conversation_id: message.conversationId,
        sequence_number: message.sequenceNumber,
        server_received_at: message.serverReceivedAt,
        chat_mode: conv.chatMode,
      };

      socket.emit('message:ack', ackPayload);
      if (typeof ack === 'function') {
        ack({ ok: true, data: ackPayload });
      }

      await logResearchEvent({
        experimentId: conv.experimentId,
        conversationId: conv.id,
        messageId: message.clientMessageId,
        sequenceNumber: message.sequenceNumber,
        actorId: user.id,
        chatMode: conv.chatMode,
        eventType: 'message_acknowledged',
        metadata: { deviceId, duplicate: isDuplicate },
      });

      if (!isDuplicate) {
        const messagePayload = formatMessagePayload(message);
        const roomName = `conv:${conv.id}`;
        const socketsInRoom = await namespace.in(roomName).fetchSockets();
        const recipientOnline = socketsInRoom.some((s) => s.data.user?.id === recipientId);

        namespace.to(roomName).emit('message:new', messagePayload);

        if (recipientOnline) {
          await messageRepository.markDelivered(message.id);
          await logResearchEvent({
            experimentId: conv.experimentId,
            conversationId: conv.id,
            messageId: message.clientMessageId,
            sequenceNumber: message.sequenceNumber,
            actorId: recipientId,
            chatMode: conv.chatMode,
            eventType: 'message_delivered',
            metadata: {
              recipientSocketCount: socketsInRoom.filter((s) => s.data.user?.id === recipientId).length,
            },
          });
        }
      }
    });

    // Event: message:received (Delivery receipt per device)
    socket.on('message:received', async (payload = {}, ack) => {
      if (!ensureAuthenticated(ack)) return;

      const parsed = receivedSchema.safeParse(payload);
      if (!parsed.success) {
        return emitError('VALIDATION_ERROR', 'Payload message:received tidak valid.', parsed.error.issues, ack);
      }

      const {
        conversation_id: conversationId,
        message_id: messageId,
        client_message_id: clientMessageId,
        sequence_number: sequenceNumber,
        device_id: reqDeviceId,
        client_received_at: clientReceivedAtRaw,
      } = parsed.data;

      const conv = await validateConversationAndMode(conversationId, ack);
      if (!conv) return;

      const identifier = messageId || clientMessageId;
      if (!identifier) {
        return emitError('VALIDATION_ERROR', 'message_id atau client_message_id wajib diisi.', null, ack);
      }

      const msg = await messageRepository.findMessageByIdOrClientId(conv.id, identifier);
      if (!msg) {
        return emitError('MESSAGE_NOT_FOUND', 'Pesan tidak ditemukan.', { identifier }, ack);
      }

      if (msg.sequenceNumber !== sequenceNumber) {
        return emitError('SEQUENCE_MISMATCH', 'Sequence number tidak sesuai.', {
          expected: msg.sequenceNumber,
          received: sequenceNumber,
        }, ack);
      }

      const deviceId = reqDeviceId || socket.data.deviceId;
      const receivedAt = clientReceivedAtRaw ? new Date(clientReceivedAtRaw) : new Date();

      const receipt = await messageRepository.upsertReceipt({
        messageId: msg.id,
        conversationId: conv.id,
        recipientId: socket.data.user.id,
        deviceId,
        deliveryMethod: 'websocket',
        deliveredAt: msg.serverReceivedAt,
        receivedAt,
      });

      await logResearchEvent({
        experimentId: conv.experimentId,
        conversationId: conv.id,
        messageId: msg.clientMessageId,
        sequenceNumber: msg.sequenceNumber,
        actorId: socket.data.user.id,
        chatMode: conv.chatMode,
        eventType: 'message_received_ack',
        eventTimestamp: receivedAt,
        metadata: {
          deviceId,
          deliveryMethod: 'websocket',
        },
      });

      const receiptUpdate = {
        conversation_id: conv.id,
        message_id: msg.id,
        client_message_id: msg.clientMessageId,
        sequence_number: msg.sequenceNumber,
        recipient_id: socket.data.user.id,
        device_id: deviceId,
        received_at: receipt.receivedAt,
        delivery_status: 'received',
      };

      namespace.to(`conv:${conv.id}`).emit('message:received', receiptUpdate);
      if (typeof ack === 'function') ack({ ok: true, data: receiptUpdate });
    });

    socket.on('disconnect', async (reason) => {
      if (!socket.data.authenticated || !socket.data.user) return;
      const joined = socket.data.joinedConversations;
      if (!joined || joined.size === 0) return;

      for (const conv of joined.values()) {
        await logResearchEvent({
          experimentId: conv.experimentId,
          conversationId: conv.id,
          actorId: socket.data.user.id,
          chatMode: conv.chatMode,
          eventType: 'connection_disconnected',
          metadata: {
            deviceId: socket.data.deviceId,
            reason,
          },
        });
      }
    });
  });
}

module.exports = {
  registerNamespaceHandlers,
  formatMessagePayload,
};
