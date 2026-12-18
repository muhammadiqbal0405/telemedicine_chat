const prisma = require('../config/prisma');

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'password_hash',
  'accesstoken',
  'access_token',
  'refreshtoken',
  'refresh_token',
  'token',
  'authorization',
  'cookie',
]);

function sanitizeMetadata(value) {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(sanitizeMetadata);
  if (typeof value === 'object') {
    const cleaned = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) {
        cleaned[key] = '[REDACTED]';
      } else {
        cleaned[key] = sanitizeMetadata(val);
      }
    }
    return cleaned;
  }
  return value;
}

const VALID_EVENT_TYPES = new Set([
  'message_sent',
  'message_server_received',
  'message_stored',
  'message_acknowledged',
  'message_delivered',
  'message_received_ack',
  'connection_disconnected',
  'connection_reconnected',
  'recovery_started',
  'recovery_message_received',
  'recovery_completed',
  'server_restarted',
]);

async function logResearchEvent({
  experimentId = null,
  conversationId = null,
  messageId = null,
  sequenceNumber = null,
  eventType,
  actorId = null,
  chatMode = 'hybrid',
  eventTimestamp = new Date(),
  metadata = {},
}) {
  if (!eventType) {
    throw new Error('eventType is required for research logging');
  }

  const safeMetadata = sanitizeMetadata(metadata || {});
  const timestamp = eventTimestamp instanceof Date ? eventTimestamp : new Date(eventTimestamp);

  const structuredPayload = {
    experiment_id: experimentId,
    conversation_id: conversationId,
    message_id: messageId,
    sequence_number: sequenceNumber ?? null,
    event_type: eventType,
    actor_id: actorId,
    chat_mode: chatMode,
    event_timestamp: timestamp.toISOString(),
    metadata: safeMetadata,
  };

  // Emit structured JSON log to stdout for container observability
  if (process.env.NODE_ENV !== 'test') {
    console.log(JSON.stringify({ level: 'research_event', ...structuredPayload }));
  }

  try {
    const record = await prisma.experimentLog.create({
      data: {
        experimentId: experimentId || null,
        conversationId: conversationId || null,
        messageId: messageId ? String(messageId) : null,
        sequenceNumber: sequenceNumber !== null && sequenceNumber !== undefined ? Number(sequenceNumber) : null,
        eventType,
        actorId: actorId || null,
        chatMode: chatMode === 'websocket_only' ? 'websocket_only' : 'hybrid',
        eventTimestamp: timestamp,
        metadata: safeMetadata,
      },
    });
    return record;
  } catch (err) {
    console.error(
      JSON.stringify({
        level: 'error',
        context: 'researchLogger.logResearchEvent',
        message: err.message,
      })
    );
    return null;
  }
}

module.exports = {
  logResearchEvent,
  sanitizeMetadata,
  VALID_EVENT_TYPES,
};
