const conversationRepository = require('../repositories/conversationRepository');
const messageRepository = require('../repositories/messageRepository');
const experimentRepository = require('../repositories/experimentRepository');
const { logResearchEvent } = require('../experiment/researchLogger');

async function verifyConversationAccess(actor, conversationId) {
  const conversation = await conversationRepository.findById(conversationId);
  if (!conversation) {
    const err = new Error('Percakapan tidak ditemukan.');
    err.statusCode = 404;
    throw err;
  }

  if (
    actor.role !== 'admin' &&
    conversation.doctorId !== actor.id &&
    conversation.patientId !== actor.id
  ) {
    const err = new Error('Anda tidak memiliki akses ke percakapan ini.');
    err.statusCode = 403;
    throw err;
  }

  return conversation;
}

async function listUserConversations(actor) {
  return conversationRepository.listForUser(actor);
}

async function getConversation(actor, conversationId) {
  return verifyConversationAccess(actor, conversationId);
}

async function getMessagesHistory(actor, conversationId, { page = 1, limit = 50 } = {}) {
  await verifyConversationAccess(actor, conversationId);
  return messageRepository.getMessagesHistory(conversationId, { page, limit });
}

async function syncMissedMessages(actor, conversationId, { afterSequence = 0, limit = 50, deviceId = 'web-client' } = {}) {
  const conversation = await verifyConversationAccess(actor, conversationId);

  // Strict architectural isolation: WebSocket-Only mode cannot use REST recovery
  if (conversation.chatMode === 'websocket_only') {
    const err = new Error('REST message recovery dinonaktifkan pada mode WebSocket Only.');
    err.statusCode = 403;
    err.code = 'SYNC_DISABLED_FOR_WS_ONLY';
    throw err;
  }

  const safeAfter = Math.max(Number(afterSequence) || 0, 0);

  await logResearchEvent({
    experimentId: conversation.experimentId,
    conversationId: conversation.id,
    actorId: actor.id,
    chatMode: conversation.chatMode,
    eventType: 'recovery_started',
    metadata: {
      afterSequence: safeAfter,
      deviceId,
      limit,
    },
  });

  const syncResult = await messageRepository.syncMessagesAfterSequence(
    conversationId,
    safeAfter,
    limit
  );

  for (const msg of syncResult.messages) {
    if (msg.recipientId === actor.id) {
      await messageRepository.upsertReceipt({
        messageId: msg.id,
        conversationId: conversation.id,
        recipientId: actor.id,
        deviceId,
        deliveryMethod: 'rest_sync',
        deliveredAt: msg.serverReceivedAt,
        receivedAt: new Date(),
      });
    }

    await logResearchEvent({
      experimentId: conversation.experimentId,
      conversationId: conversation.id,
      messageId: msg.clientMessageId,
      sequenceNumber: msg.sequenceNumber,
      actorId: actor.id,
      chatMode: conversation.chatMode,
      eventType: 'recovery_message_received',
      metadata: {
        deviceId,
        deliveryMethod: 'rest_sync',
        recipientId: msg.recipientId,
      },
    });
  }

  if (!syncResult.hasMore) {
    const completedAt = new Date();
    await logResearchEvent({
      experimentId: conversation.experimentId,
      conversationId: conversation.id,
      actorId: actor.id,
      chatMode: conversation.chatMode,
      eventType: 'recovery_completed',
      eventTimestamp: completedAt,
      metadata: {
        afterSequence: safeAfter,
        recoveredCount: syncResult.messages.length,
        lastSequence: syncResult.nextAfterSequence,
        deviceId,
      },
    });

    if (conversation.experimentId) {
      await experimentRepository.updateExperiment(conversation.experimentId, {
        recoveryCompletedAt: completedAt,
      });
    }
  }

  return syncResult;
}

module.exports = {
  verifyConversationAccess,
  listUserConversations,
  getConversation,
  getMessagesHistory,
  syncMissedMessages,
};
