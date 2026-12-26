import { createServer } from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDatabase } from './db/connect.js';
import { logger } from './utils/logger.js';
import { attachRealtime } from './realtime/socket.js';
import { ensureDemoMatch } from './simulator/seed.js';

async function main() {
  await connectDatabase();
  await ensureDemoMatch();
  const server = createServer(createApp());
  attachRealtime(server);
  server.listen(env.PORT, () => logger.info({ port: env.PORT }, 'Krikbuzz API and Socket.IO listening'));
  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Graceful shutdown requested');
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}
main().catch((error) => { logger.fatal({ error }, 'Backend failed to start'); process.exit(1); });
