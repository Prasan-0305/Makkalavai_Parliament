import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(new URL('../backend/package.json', import.meta.url));
const { PGlite } = require('@electric-sql/pglite');
const { PGLiteSocketServer } = require('@electric-sql/pglite-socket');
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const dataDir = process.env.MAKKALAVAI_PGLITE_DATA_DIR
  ? path.resolve(process.env.MAKKALAVAI_PGLITE_DATA_DIR)
  : path.join(process.env.LOCALAPPDATA || root, 'MAKKALAVAI', 'pglite');
fs.mkdirSync(dataDir, { recursive: true });

const port = Number(process.env.PG_PORT || 5432);
const host = process.env.PG_HOST || '127.0.0.1';

async function main() {
  const db = new PGlite(dataDir);
  await db.waitReady;

  const server = new PGLiteSocketServer({
    db,
    port,
    host,
  });

  await server.start();
  console.log(`[MAKKALAVAI Local PostgreSQL] PGlite socket server listening on ${host}:${port}`);
  console.log(`[MAKKALAVAI Local PostgreSQL] Data directory: ${dataDir}`);

  const shutdown = async () => {
    console.log('\nShutting down local PostgreSQL server...');
    await server.stop();
    await db.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Failed to start local PostgreSQL server:', err);
  process.exit(1);
});
