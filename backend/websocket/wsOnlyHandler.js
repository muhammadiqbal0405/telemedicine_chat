const { registerNamespaceHandlers } = require('./sharedChatHandler');

/**
 * BLOK 3 — WEBSOCKET ONLY COMPARISON MODE HANDLER
 * Namespace: /ws-only
 * Real-time messaging over Socket.IO without REST message recovery.
 */
function initWsOnlyNamespace(io) {
  const wsOnlyNamespace = io.of('/ws-only');
  registerNamespaceHandlers(wsOnlyNamespace, 'websocket_only');
  return wsOnlyNamespace;
}

module.exports = { initWsOnlyNamespace };
