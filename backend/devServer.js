const http = require('http');
const config = require('./config/env');
const { createRestApp } = require('./apiServer');
const { createSocketServer, recordServerRestartForRunningExperiments } = require('./websocket/socketServer');

// Unified local development server running REST API + Socket.IO on a single port
const app = createRestApp();
const httpServer = http.createServer(app);
createSocketServer(httpServer);

const port = config.appPort || 4000;
httpServer.listen(port, async () => {
  console.log(
    JSON.stringify({
      level: 'info',
      service: 'unified-dev-server',
      port,
      namespaces: ['/hybrid', '/ws-only'],
      message: `Unified Dev Server (REST API + Socket.IO) running on http://localhost:${port}`,
    })
  );
  await recordServerRestartForRunningExperiments();
});
