const test = require('node:test');
const assert = require('node:assert/strict');
const { v4: uuidv4 } = require('uuid');

const { computeExperimentMetrics } = require('../experiment/metricsCalculator');
const { sanitizeMetadata } = require('../experiment/researchLogger');
const authService = require('../services/authService');
const swaggerSpec = require('../config/swagger');

test('Argon2id hashes and verifies password without storing plaintext', async () => {
  const plain = 'TelemedResearch!2026';
  const hash = await authService.hashPassword(plain);
  assert.ok(hash.startsWith('$argon2id$'), 'Hash must use Argon2id');
  assert.notEqual(hash, plain);
  assert.equal(await authService.verifyPassword(hash, plain), true);
  assert.equal(await authService.verifyPassword(hash, 'WrongPassword123'), false);
});

test('Research logger redacts sensitive auth keys', () => {
  const sanitized = sanitizeMetadata({
    deviceId: 'dev-1',
    password: 'secret-password',
    accessToken: 'jwt.access.token',
    refresh_token: 'jwt.refresh.token',
    nested: {
      Authorization: 'Bearer xyz',
      safeField: 42,
    },
  });

  assert.equal(sanitized.deviceId, 'dev-1');
  assert.equal(sanitized.password, '[REDACTED]');
  assert.equal(sanitized.accessToken, '[REDACTED]');
  assert.equal(sanitized.refresh_token, '[REDACTED]');
  assert.equal(sanitized.nested.Authorization, '[REDACTED]');
  assert.equal(sanitized.nested.safeField, 42);
});

test('Metrics calculator computes 100% consistency and recovery time for Hybrid mode', () => {
  const convId = uuidv4();
  const docId = uuidv4();
  const patId = uuidv4();
  const msg1Uuid = uuidv4();
  const msg2Uuid = uuidv4();

  const t0 = new Date('2026-12-12T10:00:00.000Z');
  const tDisconnect = new Date('2026-12-12T10:00:05.000Z');
  const tMsg2 = new Date('2026-12-12T10:00:06.000Z');
  const tReconnect = new Date('2026-12-12T10:00:08.000Z');
  const tRecovered = new Date('2026-12-12T10:00:08.450Z');

  const messages = [
    {
      id: uuidv4(),
      clientMessageId: msg1Uuid,
      conversationId: convId,
      sequenceNumber: 1,
      senderId: docId,
      recipientId: patId,
      content: 'Msg 1',
      serverReceivedAt: t0,
    },
    {
      id: uuidv4(),
      clientMessageId: msg2Uuid,
      conversationId: convId,
      sequenceNumber: 2,
      senderId: docId,
      recipientId: patId,
      content: 'Msg 2 (recovered)',
      serverReceivedAt: tMsg2,
    },
  ];

  const receipts = [
    { messageId: messages[0].id, recipientId: patId, deviceId: 'd1', deliveryMethod: 'websocket' },
    { messageId: messages[1].id, recipientId: patId, deviceId: 'd1', deliveryMethod: 'rest_sync' },
  ];

  const logs = [
    { conversationId: convId, messageId: msg1Uuid, sequenceNumber: 1, eventType: 'message_sent', eventTimestamp: t0 },
    { conversationId: convId, messageId: msg1Uuid, sequenceNumber: 1, eventType: 'message_received_ack', eventTimestamp: t0 },
    { conversationId: convId, eventType: 'connection_disconnected', eventTimestamp: tDisconnect },
    { conversationId: convId, messageId: msg2Uuid, sequenceNumber: 2, eventType: 'message_sent', eventTimestamp: tMsg2 },
    { conversationId: convId, eventType: 'connection_reconnected', eventTimestamp: tReconnect },
    { conversationId: convId, messageId: msg2Uuid, sequenceNumber: 2, eventType: 'recovery_message_received', eventTimestamp: tRecovered },
    { conversationId: convId, eventType: 'recovery_completed', eventTimestamp: tRecovered },
  ];

  const metrics = computeExperimentMetrics({
    experiment: { id: 'exp-1', name: 'Hybrid Test', chatMode: 'hybrid', scenarioType: 'client_offline_recovery', status: 'completed' },
    conversations: [{ id: convId }],
    messages,
    receipts,
    logs,
  });

  assert.equal(metrics.consistencyPercent, 100);
  assert.equal(metrics.totalUniqueMessagesSent, 2);
  assert.equal(metrics.identicalMessagesCount, 2);
  assert.equal(metrics.lostMessagesCount, 0);
  assert.equal(metrics.sequenceViolations.total, 0);
  assert.equal(metrics.sequenceViolations.lateDelivery, 1);
  assert.equal(metrics.recoveryTimeMs, 3450);
});

test('Metrics calculator identifies unrecovered lost messages in WebSocket-Only mode', () => {
  const convId = uuidv4();
  const docId = uuidv4();
  const patId = uuidv4();
  const msg1Uuid = uuidv4();
  const msg2Uuid = uuidv4();

  const t0 = new Date('2026-12-12T10:00:00.000Z');
  const tDisconnect = new Date('2026-12-12T10:00:05.000Z');
  const tMsg2 = new Date('2026-12-12T10:00:06.000Z');
  const tReconnect = new Date('2026-12-12T10:00:08.000Z');

  const messages = [
    {
      id: uuidv4(),
      clientMessageId: msg1Uuid,
      conversationId: convId,
      sequenceNumber: 1,
      senderId: docId,
      recipientId: patId,
      content: 'Msg 1',
      serverReceivedAt: t0,
    },
    {
      id: uuidv4(),
      clientMessageId: msg2Uuid,
      conversationId: convId,
      sequenceNumber: 2,
      senderId: docId,
      recipientId: patId,
      content: 'Msg 2 (missed while offline)',
      serverReceivedAt: tMsg2,
    },
  ];

  // Only msg1 was received; msg2 was missed during offline and NOT recovered
  const receipts = [
    { messageId: messages[0].id, recipientId: patId, deviceId: 'd1', deliveryMethod: 'websocket' },
  ];

  const logs = [
    { conversationId: convId, messageId: msg1Uuid, sequenceNumber: 1, eventType: 'message_sent', eventTimestamp: t0 },
    { conversationId: convId, messageId: msg1Uuid, sequenceNumber: 1, eventType: 'message_received_ack', eventTimestamp: t0 },
    { conversationId: convId, eventType: 'connection_disconnected', eventTimestamp: tDisconnect },
    { conversationId: convId, messageId: msg2Uuid, sequenceNumber: 2, eventType: 'message_sent', eventTimestamp: tMsg2 },
    { conversationId: convId, eventType: 'connection_reconnected', eventTimestamp: tReconnect },
  ];

  const metrics = computeExperimentMetrics({
    experiment: { id: 'exp-2', name: 'WS-Only Test', chatMode: 'websocket_only', scenarioType: 'client_offline_recovery', status: 'completed' },
    conversations: [{ id: convId }],
    messages,
    receipts,
    logs,
  });

  assert.equal(metrics.consistencyPercent, 50);
  assert.equal(metrics.identicalMessagesCount, 1);
  assert.equal(metrics.lostMessagesCount, 1);
  assert.equal(metrics.recoveryTimeMs, null);
});

test('Swagger OpenAPI spec documents all required REST domains and Socket.IO events', () => {
  const requiredPaths = [
    '/auth/register',
    '/auth/login',
    '/auth/refresh',
    '/auth/logout',
    '/auth/me',
    '/users',
    '/doctors',
    '/schedules',
    '/consultations',
    '/conversations/{id}/messages',
    '/conversations/{id}/messages/sync',
    '/medical-records',
    '/experiments',
    '/experiments/metrics',
  ];
  for (const p of requiredPaths) {
    assert.ok(swaggerSpec.paths[p], `Missing Swagger path: ${p}`);
  }
  assert.ok(swaggerSpec.info.description.includes('message:send'));
  assert.ok(swaggerSpec.info.description.includes('connection:reconnected'));
});
