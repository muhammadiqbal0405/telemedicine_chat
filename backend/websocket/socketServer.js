const { Server } = require('socket.io');
const config = require('../config/env');
const prisma = require('../config/prisma');
const { initHybridNamespace } = require('./hybridHandler');
const { initWsOnlyNamespace } = require('./wsOnlyHandler');
const { logResearchEvent } = require('../experiment/researchLogger');

async function recordServerRestartForRunningExperiments() {
  try {
    const runningExps = await prisma.experiment.findMany({
      where: { status: 'running' },
      include: { conversations: { select: { id: true } } },
    });

    for (const exp of runningExps) {
      await logResearchEvent({
        experimentId: exp.id,
        conversationId: exp.conversations[0]?.id || null,
        chatMode: exp.chatMode,
        eventType: 'server_restarted',
        metadata: {
          service: 'websocket-service',
          timestamp: new Date().toISOString(),
        },
      });
    }
  } catch (err) {
    console.error('Failed to record server_restarted event:', err.message);
  }
}

function createSocketServer(httpServer) {
  const allowedOrigins = config.frontendOrigin
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins.length > 0 ? allowedOrigins : true,
      credentials: true,
    },
    pingInterval: 10000,
    pingTimeout: 5000,
    transports: ['websocket', 'polling'],
  });

  // Block 2: Hybrid Namespace
  initHybridNamespace(io);

  // Block 3: WebSocket Only Comparison Namespace
  initWsOnlyNamespace(io);

  return io;
}

module.exports = {
  createSocketServer,
  recordServerRestartForRunningExperiments,
};
