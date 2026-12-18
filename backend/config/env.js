require('dotenv').config();

let runtimeDefaultChatMode = process.env.CHAT_MODE === 'websocket_only' ? 'websocket_only' : 'hybrid';

const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  appPort: Number(process.env.APP_PORT) || 4000,
  wsPort: Number(process.env.WS_PORT) || 4001,
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL,
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'dev_access_secret_key_change_in_production_123456',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_key_change_in_production_123456',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  rateLimitMaxRequests: Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 500,
  internalServiceSecret: process.env.INTERNAL_SERVICE_SECRET || 'internal_research_secret',
  getDefaultChatMode() {
    return runtimeDefaultChatMode;
  },
  setDefaultChatMode(mode) {
    if (mode !== 'hybrid' && mode !== 'websocket_only') {
      throw new Error('Invalid CHAT_MODE. Must be hybrid or websocket_only.');
    }
    runtimeDefaultChatMode = mode;
    return runtimeDefaultChatMode;
  },
};

module.exports = config;
