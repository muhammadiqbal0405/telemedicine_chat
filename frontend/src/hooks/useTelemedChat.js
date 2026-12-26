import { useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { v4 as uuidv4 } from 'uuid';
import { conversationsApi, getAccessToken } from '../services/api';
import { getDeviceId } from '../services/deviceId';

function normalizeMessage(m) {
  return {
    id: m.id,
    client_message_id: m.client_message_id || m.clientMessageId,
    conversation_id: m.conversation_id || m.conversationId,
    sequence_number: Number(m.sequence_number ?? m.sequenceNumber ?? 0),
    sender_id: m.sender_id || m.senderId,
    recipient_id: m.recipient_id || m.recipientId,
    content: m.content,
    client_sent_at: m.client_sent_at || m.clientSentAt,
    server_received_at: m.server_received_at || m.serverReceivedAt,
    client_received_at: m.client_received_at || m.clientReceivedAt,
    delivery_status: m.delivery_status || m.deliveryStatus || 'stored',
    receipts: m.receipts || [],
  };
}

function mergeAndSortMessages(existingList, incomingList) {
  const byClientId = new Map();
  for (const raw of existingList) {
    const msg = normalizeMessage(raw);
    if (msg.client_message_id) {
      byClientId.set(msg.client_message_id, msg);
    }
  }
  for (const raw of incomingList) {
    const msg = normalizeMessage(raw);
    if (!msg.client_message_id) continue;
    const prev = byClientId.get(msg.client_message_id);
    if (!prev || (msg.sequence_number > 0 && prev.sequence_number === 0) || msg.receipts?.length >= (prev.receipts?.length || 0)) {
      byClientId.set(msg.client_message_id, { ...prev, ...msg });
    }
  }
  return Array.from(byClientId.values()).sort((a, b) => {
    if (a.sequence_number && b.sequence_number) {
      return a.sequence_number - b.sequence_number;
    }
    if (a.sequence_number && !b.sequence_number) return -1;
    if (!a.sequence_number && b.sequence_number) return 1;
    return new Date(a.client_sent_at) - new Date(b.client_sent_at);
  });
}

export function useTelemedChat(conversationId, currentUser) {
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState('connecting'); // connecting | connected | disconnected | recovering
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [counterpartTyping, setCounterpartTyping] = useState(false);
  const [recoveryStats, setRecoveryStats] = useState({ lastRecoveredCount: 0, lastSyncAt: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const socketRef = useRef(null);
  const messagesRef = useRef([]);
  const deviceIdRef = useRef(getDeviceId());
  const hasConnectedOnceRef = useRef(false);
  const pendingQueueRef = useRef([]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const getLastSequence = useCallback(() => {
    return messagesRef.current.reduce(
      (max, m) => (m.sequence_number > max ? m.sequence_number : max),
      0
    );
  }, []);

  const performHybridRecovery = useCallback(
    async (convId) => {
      setConnectionStatus('recovering');
      try {
        let afterSeq = getLastSequence();
        let hasMore = true;
        let totalRecovered = 0;

        while (hasMore) {
          const res = await conversationsApi.sync(convId, afterSeq, deviceIdRef.current, 50);
          const batch = res.data || [];
          if (batch.length > 0) {
            setMessages((prev) => mergeAndSortMessages(prev, batch));
            totalRecovered += batch.length;
          }
          hasMore = Boolean(res.syncMeta?.hasMore);
          afterSeq = res.syncMeta?.nextAfterSequence ?? afterSeq;
          if (!hasMore || batch.length === 0) break;
        }

        setRecoveryStats({
          lastRecoveredCount: totalRecovered,
          lastSyncAt: new Date().toISOString(),
        });
      } catch (err) {
        console.error('Hybrid recovery error:', err);
      } finally {
        setConnectionStatus('connected');
      }
    },
    [getLastSequence]
  );

  const flushPendingQueue = useCallback((socket) => {
    if (!socket || !socket.connected) return;
    const queue = [...pendingQueueRef.current];
    pendingQueueRef.current = [];

    for (const item of queue) {
      socket.emit('message:send', item, (ackRes) => {
        if (ackRes?.ok && ackRes.data) {
          setMessages((prev) =>
            prev.map((m) =>
              m.client_message_id === item.client_message_id
                ? {
                    ...m,
                    id: ackRes.data.id,
                    sequence_number: ackRes.data.sequence_number,
                    server_received_at: ackRes.data.server_received_at,
                    delivery_status: 'stored',
                  }
                : m
            )
          );
        }
      });
    }
  }, []);

  useEffect(() => {
    if (!conversationId || !currentUser) return undefined;

    let active = true;
    hasConnectedOnceRef.current = false;

    async function initChat() {
      setLoading(true);
      setError(null);
      try {
        const [convRes, histRes] = await Promise.all([
          conversationsApi.detail(conversationId),
          conversationsApi.messages(conversationId, { page: 1, limit: 200 }),
        ]);
        if (!active) return;

        const conv = convRes.data;
        setConversation(conv);
        const initialMsgs = mergeAndSortMessages([], histRes.data || []);
        setMessages(initialMsgs);
        messagesRef.current = initialMsgs;

        const namespacePath = conv.chatMode === 'websocket_only' ? '/ws-only' : '/hybrid';
        const wsBase = import.meta.env.VITE_WS_URL || '';
        const socketUrl = wsBase ? `${wsBase}${namespacePath}` : namespacePath;

        const socket = io(socketUrl, {
          path: '/socket.io',
          transports: ['websocket', 'polling'],
          auth: {
            token: getAccessToken(),
            device_id: deviceIdRef.current,
          },
          reconnection: true,
          reconnectionAttempts: Infinity,
          reconnectionDelay: 1000,
          reconnectionDelayMax: 5000,
        });

        socketRef.current = socket;

        socket.on('connect', () => {
          if (!active) return;
          const isReconnect = hasConnectedOnceRef.current;
          hasConnectedOnceRef.current = true;

          socket.emit('connection:authenticate', {
            token: getAccessToken(),
            conversation_id: conv.id,
            device_id: deviceIdRef.current,
          });

          socket.emit(
            'connection:reconnected',
            {
              conversation_id: conv.id,
              last_sequence: getLastSequence(),
              device_id: deviceIdRef.current,
              is_initial_join: !isReconnect,
              is_reconnect: isReconnect,
            },
            async () => {
              if (!active) return;
              // CRITICAL RESEARCH DIFFERENCE:
              // Mode A (hybrid) calls REST sync after reconnect.
              // Mode B (websocket_only) NEVER calls REST sync.
              if (isReconnect && conv.chatMode === 'hybrid') {
                await performHybridRecovery(conv.id);
              } else {
                setConnectionStatus('connected');
              }
              flushPendingQueue(socket);
            }
          );
        });

        socket.on('disconnect', () => {
          if (!active) return;
          setConnectionStatus('disconnected');
        });

        socket.on('connect_error', (err) => {
          if (!active) return;
          setConnectionStatus('disconnected');
          setError(err.message);
        });

        socket.on('connection:error', (payload) => {
          if (!active) return;
          setError(payload.message || 'Kesalahan koneksi WebSocket');
        });

        socket.on('message:ack', (ack) => {
          if (!active) return;
          setMessages((prev) =>
            prev.map((m) =>
              m.client_message_id === ack.client_message_id
                ? {
                    ...m,
                    id: ack.id,
                    sequence_number: ack.sequence_number,
                    server_received_at: ack.server_received_at,
                    delivery_status: m.delivery_status === 'received' ? 'received' : 'stored',
                  }
                : m
            )
          );
        });

        socket.on('message:new', (rawMsg) => {
          if (!active) return;
          const msg = normalizeMessage(rawMsg);
          setMessages((prev) => mergeAndSortMessages(prev, [msg]));

          // Confirm receipt to server if current user is the recipient
          if (msg.recipient_id === currentUser.id) {
            socket.emit('message:received', {
              conversation_id: msg.conversation_id,
              message_id: msg.id,
              client_message_id: msg.client_message_id,
              sequence_number: msg.sequence_number,
              device_id: deviceIdRef.current,
              client_received_at: new Date().toISOString(),
            });
          }
        });

        socket.on('message:received', (receiptEvt) => {
          if (!active) return;
          setMessages((prev) =>
            prev.map((m) =>
              m.client_message_id === receiptEvt.client_message_id
                ? {
                    ...m,
                    delivery_status: m.delivery_status === 'read' ? 'read' : 'received',
                    client_received_at: receiptEvt.received_at,
                  }
                : m
            )
          );
        });

        socket.on('message:read', (readEvt) => {
          if (!active) return;
          setMessages((prev) =>
            prev.map((m) =>
              m.client_message_id === readEvt.client_message_id
                ? { ...m, delivery_status: 'read' }
                : m
            )
          );
        });

        socket.on('typing:update', (evt) => {
          if (!active || evt.user_id === currentUser.id) return;
          setCounterpartTyping(Boolean(evt.is_typing));
        });
      } catch (err) {
        if (!active) return;
        setError(err.response?.data?.message || err.message || 'Gagal memuat percakapan.');
      } finally {
        if (active) setLoading(false);
      }
    }

    initChat();

    return () => {
      active = false;
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [conversationId, currentUser, getLastSequence, performHybridRecovery, flushPendingQueue]);

  const sendMessage = useCallback(
    (content) => {
      const trimmed = String(content || '').trim();
      if (!trimmed || !conversation || !currentUser) return null;

      const clientMessageId = uuidv4();
      const clientSentAt = new Date().toISOString();
      const recipientId =
        currentUser.id === conversation.doctorId ? conversation.patientId : conversation.doctorId;

      const optimisticMsg = {
        id: null,
        client_message_id: clientMessageId,
        conversation_id: conversation.id,
        sequence_number: 0,
        sender_id: currentUser.id,
        recipient_id: recipientId,
        content: trimmed,
        client_sent_at: clientSentAt,
        server_received_at: null,
        client_received_at: null,
        delivery_status: 'sending',
        receipts: [],
      };

      setMessages((prev) => [...prev, optimisticMsg]);

      const payload = {
        client_message_id: clientMessageId,
        conversation_id: conversation.id,
        content: trimmed,
        client_sent_at: clientSentAt,
        device_id: deviceIdRef.current,
      };

      const socket = socketRef.current;
      if (socket && socket.connected && !simulatedOffline) {
        socket.emit('message:send', payload, (ackRes) => {
          if (ackRes?.ok && ackRes.data) {
            setMessages((prev) =>
              prev.map((m) =>
                m.client_message_id === clientMessageId
                  ? {
                      ...m,
                      id: ackRes.data.id,
                      sequence_number: ackRes.data.sequence_number,
                      server_received_at: ackRes.data.server_received_at,
                      delivery_status: m.delivery_status === 'received' ? 'received' : 'stored',
                    }
                  : m
              )
            );
          }
        });
      } else {
        // Queue locally with same UUID so reconnect retries without duplication
        pendingQueueRef.current.push(payload);
      }

      return clientMessageId;
    },
    [conversation, currentUser, simulatedOffline]
  );

  const toggleSimulatedOffline = useCallback(() => {
    const socket = socketRef.current;
    if (!socket) return;

    if (!simulatedOffline) {
      setSimulatedOffline(true);
      setConnectionStatus('disconnected');
      socket.disconnect();
    } else {
      setSimulatedOffline(false);
      setConnectionStatus('connecting');
      socket.auth = {
        token: getAccessToken(),
        device_id: deviceIdRef.current,
      };
      socket.connect();
    }
  }, [simulatedOffline]);

  const emitTyping = useCallback(
    (isTyping) => {
      const socket = socketRef.current;
      if (!socket || !socket.connected || !conversation) return;
      socket.emit(isTyping ? 'typing:start' : 'typing:stop', {
        conversation_id: conversation.id,
      });
    },
    [conversation]
  );

  return {
    conversation,
    messages,
    connectionStatus,
    simulatedOffline,
    counterpartTyping,
    recoveryStats,
    deviceId: deviceIdRef.current,
    loading,
    error,
    sendMessage,
    emitTyping,
    toggleSimulatedOffline,
  };
}
