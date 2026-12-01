import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(path.join(root, 'backend/package.json'));
const { PGlite } = require('@electric-sql/pglite');
const { PGLiteSocketServer } = require('@electric-sql/pglite-socket');
const dotenv = require('dotenv');

const pythonExe = path.join(
  process.env.LOCALAPPDATA || '',
  'Programs',
  'Python',
  'Python314-32',
  'python.exe'
);
const pythonLauncher = path.join(
  process.env.LOCALAPPDATA || '',
  'Programs',
  'Python',
  'Launcher',
  'py.exe'
);

const children = [];
const backendEnv = dotenv.config({ path: path.join(root, 'backend', '.env') }).parsed || {};
const configuredDatabaseUrl = process.env.DATABASE_URL || backendEnv.DATABASE_URL;

function getLocalDatabaseUrl() {
  if (!configuredDatabaseUrl) {
    throw new Error('DATABASE_URL must be configured in backend/.env before starting the backend.');
  }

  const url = new URL(configuredDatabaseUrl);
  url.hostname = '127.0.0.1';
  url.port = '5432';
  url.username = 'postgres';
  url.password = 'postgres';
  url.pathname = '/template1';
  url.searchParams.set('schema', 'public');
  url.searchParams.set('pgbouncer', 'true');
  url.searchParams.set('connection_limit', '1');
  url.searchParams.set('sslmode', 'disable');
  return url.toString();
}

function spawnService(name, cmd, args, cwd, extraEnv = {}) {
  const proc = spawn(cmd, args, {
    cwd,
    env: { ...process.env, ...extraEnv },
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: false,
  });

  proc.stdout.on('data', (d) => {
    for (const line of d.toString().split(/\r?\n/).filter(Boolean)) {
      console.log(`[${name}] ${line}`);
    }
  });
  proc.stderr.on('data', (d) => {
    for (const line of d.toString().split(/\r?\n/).filter(Boolean)) {
      console.error(`[${name}] ${line}`);
    }
  });
  proc.on('error', (err) => {
    console.error(`[${name}] failed to start: ${err.message}`);
  });
  proc.on('exit', (code) => {
    console.log(`[${name}] exited with code ${code}`);
  });
  children.push(proc);
  return proc;
}

function runCommand(name, cmd, args, cwd, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, {
      cwd,
      env: { ...process.env, ...extraEnv },
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: false,
    });

    proc.stdout.on('data', (d) => {
      for (const line of d.toString().split(/\r?\n/).filter(Boolean)) {
        console.log(`[${name}] ${line}`);
      }
    });
    proc.stderr.on('data', (d) => {
      for (const line of d.toString().split(/\r?\n/).filter(Boolean)) {
        console.error(`[${name}] ${line}`);
      }
    });
    proc.on('error', reject);
    proc.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${name} exited with code ${code}`));
    });
  });
}

async function main() {
  const dataDir = process.env.MAKKALAVAI_PGLITE_DATA_DIR
    ? path.resolve(process.env.MAKKALAVAI_PGLITE_DATA_DIR)
    : path.join(process.env.LOCALAPPDATA || root, 'MAKKALAVAI', 'pglite');
  fs.mkdirSync(dataDir, { recursive: true });

  const db = new PGlite(dataDir);
  await db.waitReady;

  const pgServer = new PGLiteSocketServer({ db, port: 5432, host: '127.0.0.1' });
  await pgServer.start();
  console.log(`[POSTGRES] PGlite PostgreSQL server ready on 127.0.0.1:5432 (${dataDir})`);

  const databaseUrl = getLocalDatabaseUrl();
  const backendDir = path.join(root, 'backend');
  const npm = process.platform === 'win32' ? 'cmd.exe' : 'npm';
  const npmPrefix = process.platform === 'win32' ? ['/d', '/s', '/c', 'npm'] : [];
  await runCommand('DATABASE SCHEMA', npm, [...npmPrefix, 'run', 'prisma:push'], backendDir, {
    DATABASE_URL: databaseUrl,
  });
  await runCommand('DATABASE SEED', npm, [...npmPrefix, 'run', 'prisma:seed'], backendDir, {
    DATABASE_URL: databaseUrl,
  });

  const aiArgs = ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8000'];
  if (fs.existsSync(pythonExe)) {
    spawnService('AI-SERVICE', pythonExe, aiArgs, path.join(root, 'ai-service'));
  } else if (fs.existsSync(pythonLauncher)) {
    spawnService('AI-SERVICE', pythonLauncher, ['-3', ...aiArgs], path.join(root, 'ai-service'));
  } else if (process.platform === 'win32') {
    spawnService('AI-SERVICE', 'py.exe', ['-3', ...aiArgs], path.join(root, 'ai-service'));
  } else {
    console.warn('[AI-SERVICE] Python was not found; the web app and API will start without AI features.');
  }

  spawnService(
    'BACKEND',
    'cmd.exe',
    ['/c', 'npm run dev'],
    path.join(root, 'backend'),
    { DATABASE_URL: databaseUrl }
  );
  spawnService('FRONTEND', 'cmd.exe', ['/c', 'npm run dev -- --host 127.0.0.1 --port 5173'], path.join(root, 'frontend'));

  console.log('\n==============================================================');
  console.log('MAKKALAVAI Full-Stack Environment Running:');
  console.log('  Frontend Web App : http://localhost:5173');
  console.log('  Backend REST/WS  : http://localhost:4000');
  console.log('  Python AI Service: http://127.0.0.1:8000/docs');
  console.log('  PostgreSQL       : 127.0.0.1:5432');
  console.log('==============================================================\n');

  const shutdown = async () => {
    console.log('\nStopping MAKKALAVAI services...');
    for (const c of children) {
      try {
        c.kill();
      } catch {
        // ignore
      }
    }
    await pgServer.stop();
    await db.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('dev-all fatal error:', err);
  process.exit(1);
});
