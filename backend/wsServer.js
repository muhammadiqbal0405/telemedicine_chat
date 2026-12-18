const http = require('http');
const express = require('express');
const config = require('./config/env');
const prisma = require('./config/prisma');
const { createSocketServer, recordServerRestartForRunningExperiments } = require('./websocket/socketServer');

function createWsAppServer() {
  const app = express();
  app.use(express.json());

  app.get('/ws-health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({
        success: true,
        service: 'websocket-service',
        namespaces: ['/hybrid', '/ws-only'],
        status: 'healthy',
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      res.status(503).json({
        success: false,
        service: 'websocket-service',
        status: 'unhealthy',
        message: err.message,
      });
    }
  });

  const httpServer = http.createServer(app);
  const io = createSocketServer(httpServer);

  return { app, httpServer, io };
}

if (require.main === module) {
  const { httpServer } = createWsAppServer();
  httpServer.listen(config.wsPort, async () => {
    console.log(
      JSON.stringify({
        level: 'info',
        service: 'websocket-service',
        port: config.wsPort,
        namespaces: ['/hybrid', '/ws-only'],
        message: `WebSocket Service (Block 2 Hybrid & Block 3 WS-Only) running on port ${config.wsPort}`,
      })
    );
    await recordServerRestartForRunningExperiments();
  });

  process.on('SIGTERM', () => httpServer.close(() => process.exit(0)));
  process.on('SIGINT', () => httpServer.close(() => process.exit(0)));
}

module.exports = { createWsAppServer };
