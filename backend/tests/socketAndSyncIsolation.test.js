const test = require('node:test');
const assert = require('node:assert/strict');
const { v4: uuidv4 } = require('uuid');
const { io: ioClient } = require('socket.io-client');

const messageService = require('../services/messageService');
const conversationRepository = require('../repositories/conversationRepository');
const messageRepository = require('../repositories/messageRepository');
const experimentRepository = require('../repositories/experimentRepository');
const prisma = require('../config/prisma');
const { createWsAppServer } = require('../wsServer');

test('messageService.syncMissedMessages blocks websocket_only mode and allows hybrid mode', async () => {
  const doctorId = uuidv4();
  const patientId = uuidv4();
  const convWsId = uuidv4();
  const convHybridId = uuidv4();
  const expId = uuidv4();

  const origFindConv = conversationRepository.findById;
  const origSync = messageRepository.syncMessagesAfterSequence;
  const origUpsertReceipt = messageRepository.upsertReceipt;
  const origUpdateExp = experimentRepository.updateExperiment;
  const origLogCreate = prisma.experimentLog.create;

  const loggedEvents = [];
  prisma.experimentLog.create = async ({ data }) => {
    loggedEvents.push(data);
    return data;
  };
  experimentRepository.updateExperiment = async () => ({});
  messageRepository.upsertReceipt = async (d) => d;

  try {
    // 1. Test WebSocket-Only isolation -> MUST reject with 403 SYNC_DISABLED_FOR_WS_ONLY
    conversationRepository.findById = async () => ({
      id: convWsId,
      doctorId,
      patientId,
      experimentId: expId,
      chatMode: 'websocket_only',
    });

    await assert.rejects(
      () =>
        messageService.syncMissedMessages(
          { id: patientId, role: 'patient' },
          convWsId,
          { afterSequence: 1 }
        ),
      (err) => err.statusCode === 403 && err.code === 'SYNC_DISABLED_FOR_WS_ONLY'
    );

    // 2. Test Hybrid mode -> MUST recover messages and log recovery_started, recovery_message_received, recovery_completed
    conversationRepository.findById = async () => ({
      id: convHybridId,
      doctorId,
      patientId,
      experimentId: expId,
      chatMode: 'hybrid',
    });
    messageRepository.syncMessagesAfterSequence = async () => ({
      messages: [
        {
          id: uuidv4(),
          clientMessageId: uuidv4(),
          conversationId: convHybridId,
          sequenceNumber: 2,
          senderId: doctorId,
          recipientId: patientId,
          content: 'Recovered message #2',
          serverReceivedAt: new Date(),
        },
      ],
      hasMore: false,
      afterSequence: 1,
      nextAfterSequence: 2,
      limit: 50,
    });

    const result = await messageService.syncMissedMessages(
      { id: patientId, role: 'patient' },
      convHybridId,
      { afterSequence: 1, deviceId: 'test-dev-1' }
    );

    assert.equal(result.messages.length, 1);
    assert.equal(result.nextAfterSequence, 2);
    const eventNames = loggedEvents.map((e) => e.eventType);
    assert.deepEqual(eventNames, [
      'recovery_started',
      'recovery_message_received',
      'recovery_completed',
    ]);
  } finally {
    conversationRepository.findById = origFindConv;
    messageRepository.syncMessagesAfterSequence = origSync;
    messageRepository.upsertReceipt = origUpsertReceipt;
    experimentRepository.updateExperiment = origUpdateExp;
    prisma.experimentLog.create = origLogCreate;
  }
});

test('WebSocket Server exposes /hybrid and /ws-only namespaces and enforces authentication & ping/pong', async () => {
  const { httpServer, io } = createWsAppServer();
  await new Promise((resolve) => httpServer.listen(0, resolve));
  const { port } = httpServer.address();

  const clientHybrid = ioClient(`http://127.0.0.1:${port}/hybrid`, {
    path: '/socket.io',
    transports: ['websocket'],
  });
  const clientWsOnly = ioClient(`http://127.0.0.1:${port}/ws-only`, {
    path: '/socket.io',
    transports: ['websocket'],
  });

  try {
    await Promise.all([
      new Promise((resolve) => clientHybrid.on('connect', resolve)),
      new Promise((resolve) => clientWsOnly.on('connect', resolve)),
    ]);

    const pongHybrid = await new Promise((resolve) => {
      clientHybrid.once('connection:pong', resolve);
      clientHybrid.emit('connection:ping', { client_timestamp: new Date().toISOString() });
    });
    assert.equal(pongHybrid.chat_mode, 'hybrid');

    const pongWsOnly = await new Promise((resolve) => {
      clientWsOnly.once('connection:pong', resolve);
      clientWsOnly.emit('connection:ping', { client_timestamp: new Date().toISOString() });
    });
    assert.equal(pongWsOnly.chat_mode, 'websocket_only');

    // Unauthenticated message:send must emit connection:error UNAUTHORIZED
    const errRes = await new Promise((resolve) => {
      clientHybrid.emit(
        'message:send',
        {
          client_message_id: uuidv4(),
          conversation_id: uuidv4(),
          content: 'Unauthorized test',
        },
        resolve
      );
    });
    assert.equal(errRes.ok, false);
    assert.equal(errRes.error.code, 'UNAUTHORIZED');
  } finally {
    clientHybrid.disconnect();
    clientWsOnly.disconnect();
    io.close();
    await new Promise((resolve) => httpServer.close(resolve));
  }
});
