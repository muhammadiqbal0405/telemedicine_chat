const { registerNamespaceHandlers } = require('./sharedChatHandler');

/**
 * BLOK 2 — HYBRID WEBSOCKET HANDLER
 * Namespace: /hybrid
 * Real-time messaging over Socket.IO with REST recovery support on reconnect.
 */
function initHybridNamespace(io) {
  const hybridNamespace = io.of('/hybrid');
  registerNamespaceHandlers(hybridNamespace, 'hybrid');
  return hybridNamespace;
}

module.exports = { initHybridNamespace };
