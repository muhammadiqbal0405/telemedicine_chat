const config = require('../config/env');
const prisma = require('../config/prisma');

async function healthCheck(_req, res) {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      success: true,
      service: 'rest-api',
      status: 'healthy',
      defaultChatMode: config.getDefaultChatMode(),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(503).json({
      success: false,
      service: 'rest-api',
      status: 'unhealthy',
      message: err.message,
    });
  }
}

function getSystemSettings(_req, res) {
  res.json({
    success: true,
    data: {
      defaultChatMode: config.getDefaultChatMode(),
      availableModes: ['hybrid', 'websocket_only'],
      architecture: {
        block1: 'REST API Server (Express + Prisma + PostgreSQL)',
        block2: 'WebSocket Server Hybrid Namespace (/hybrid)',
        block3: 'WebSocket Only Comparison Namespace (/ws-only)',
      },
      nodeEnv: config.nodeEnv,
      uptimeSeconds: Math.round(process.uptime()),
    },
  });
}

function updateSystemSettings(req, res, next) {
  try {
    const { defaultChatMode } = req.body;
    const updated = config.setDefaultChatMode(defaultChatMode);
    res.json({
      success: true,
      message: `Mode default sistem untuk konsultasi baru diubah ke '${updated}'.`,
      data: {
        defaultChatMode: updated,
      },
    });
  } catch (err) {
    err.statusCode = 400;
    next(err);
  }
}

module.exports = {
  healthCheck,
  getSystemSettings,
  updateSystemSettings,
};
