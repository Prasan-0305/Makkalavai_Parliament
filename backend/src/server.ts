import http from 'node:http';
import { createApp } from './app';
import { env } from './config/env';
import { initSocketServer } from './services/realtimeOrchestrator';
import { prisma } from './lib/prisma';

async function bootstrap() {
  const app = createApp();
  const httpServer = http.createServer(app);
  initSocketServer(httpServer);

  await prisma.$connect();

  httpServer.listen(env.port, () => {
    console.log(`[MAKKALAVAI Backend] Listening on http://localhost:${env.port}`);
    console.log(`[MAKKALAVAI Backend] Socket.IO real-time hub initialized`);
  });

  const shutdown = async () => {
    await prisma.$disconnect();
    httpServer.close(() => process.exit(0));
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('Failed to start MAKKALAVAI Backend:', err);
  process.exit(1);
});
