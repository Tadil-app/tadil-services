import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createConnection } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

let PrismaClient;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const TEST_DB_NAME = 'tadil_mobile_api_functional_test';
const DEFAULT_PORT = process.env.MOBILE_API_FUNCTIONAL_PORT || '4455';

function loadDotEnv() {
  const envPath = join(root, '.env');
  if (!existsSync(envPath)) return;
  for (const raw of readFileSync(envPath, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq);
    let value = line.slice(eq + 1);
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

function parseDbUrl(url) {
  const parsed = new URL(url);
  return {
    hostname: parsed.hostname,
    database: decodeURIComponent(parsed.pathname.replace(/^\//, '')),
  };
}

function withDatabase(url, database) {
  const parsed = new URL(url);
  parsed.pathname = `/${database}`;
  return parsed.toString();
}

function assertIsolatedDatabase(url) {
  const { hostname, database } = parseDbUrl(url);
  if (!['localhost', '127.0.0.1'].includes(hostname)) {
    throw new Error('Functional API tests require a local PostgreSQL database');
  }
  if (database !== TEST_DB_NAME) {
    throw new Error(
      `Functional API tests must use the isolated database ${TEST_DB_NAME}`
    );
  }
}

async function ensureDatabase(adminUrl, database) {
  const admin = new PrismaClient({
    datasources: { db: { url: adminUrl } },
  });
  try {
    const rows = await admin.$queryRawUnsafe(
      `SELECT 1 FROM pg_database WHERE datname = '${database}'`
    );
    if (!Array.isArray(rows) || rows.length === 0) {
      await admin.$executeRawUnsafe(`CREATE DATABASE "${database}"`);
    }
  } finally {
    await admin.$disconnect();
  }
}

function run(command, args, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: root,
      stdio: 'inherit',
      env: { ...process.env, ...extraEnv },
    });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(' ')} exited with ${code}`));
    });
  });
}

function waitForPort(port, timeoutMs = 60000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const tryOnce = () => {
      const socket = createConnection({ host: '127.0.0.1', port: Number(port) });
      socket.on('connect', () => {
        socket.end();
        resolve();
      });
      socket.on('error', () => {
        socket.destroy();
        if (Date.now() - started > timeoutMs) {
          reject(new Error(`Mobile API did not start on port ${port}`));
          return;
        }
        setTimeout(tryOnce, 500);
      });
    };
    tryOnce();
  });
}

async function cityCount(databaseUrl) {
  const prisma = new PrismaClient({
    datasources: { db: { url: databaseUrl } },
  });
  try {
    return await prisma.city.count();
  } catch {
    return 0;
  } finally {
    await prisma.$disconnect();
  }
}

async function loadPrismaClient() {
  if (!PrismaClient) {
    ({ PrismaClient } = await import('@prisma/client'));
  }
}

async function main() {
  loadDotEnv();

  const sourceDb =
    process.env.TADIL_DB ||
    'postgresql://tadil:Tadil%21@localhost:5432/tadil';
  const adminUrl = withDatabase(sourceDb, 'postgres');
  const testDbUrl =
    process.env.MOBILE_API_FUNCTIONAL_DB || withDatabase(sourceDb, TEST_DB_NAME);

  assertIsolatedDatabase(testDbUrl);

  const env = {
    TADIL_DB: testDbUrl,
    PORT: DEFAULT_PORT,
    JWT_SECRET:
      process.env.JWT_SECRET || 'functional-test-jwt-secret-change-me',
    TADIL_MOBILE_API: `http://localhost:${DEFAULT_PORT}`,
    CHECKOUT_SKIP_PAYMENT: 'true',
    MINIO_ENDPOINT: process.env.MINIO_ENDPOINT || 'localhost',
    MINIO_PORT: process.env.MINIO_PORT || '9002',
    MINIO_ACCESS_KEY: process.env.MINIO_ACCESS_KEY || 'tadil',
    MINIO_SECRET_KEY: process.env.MINIO_SECRET_KEY || 'TadilMinio!',
    MINIO_USE_SSL: process.env.MINIO_USE_SSL || 'false',
    MINIO_BUCKET: process.env.MINIO_BUCKET || 'tadil',
    NODE_ENV: 'development',
  };

  mkdirSync(join(root, 'uploads'), { recursive: true });
  mkdirSync(join(root, 'test-output/mobile-api-functional'), { recursive: true });

  await run('npx', ['prisma', 'generate', '--schema=./libs/infra/tadil-database/prisma/schema.prisma'], env);
  await loadPrismaClient();
  await ensureDatabase(adminUrl, TEST_DB_NAME);
  await run('npx', ['prisma', 'migrate', 'deploy', '--schema=./libs/infra/tadil-database/prisma/schema.prisma'], env);

  if ((await cityCount(testDbUrl)) === 0) {
    await run('npx', ['tsx', 'libs/infra/tadil-database/prisma/seed.ts'], env);
  }
  await run('node', ['scripts/seed-mobile-api-functional.mjs'], env);

  if (process.env.MOBILE_API_FUNCTIONAL_SKIP_BUILD !== 'true') {
    await run('npx', ['nx', 'build', 'tadil-mobile-api'], env);
  }

  const api = spawn('node', ['dist/apps/tadil-mobile-api/main.js'], {
    cwd: root,
    env: { ...process.env, ...env },
    stdio: 'inherit',
  });

  const stopApi = () => {
    if (!api.killed) api.kill('SIGTERM');
  };
  process.on('exit', stopApi);
  process.on('SIGINT', () => {
    stopApi();
    process.exit(130);
  });

  try {
    await waitForPort(DEFAULT_PORT);
    const postmanBin = existsSync(join(root, 'node_modules/.bin/postman'))
      ? join(root, 'node_modules/.bin/postman')
      : 'postman';
    await run(
      postmanBin,
      [
        'collection',
        'run',
        'postman/collections/Tadil Mobile API',
        '-e',
        'postman/environments/Local.environment.yaml',
        '--env-var',
        `base_url=http://localhost:${DEFAULT_PORT}/api`,
        '--output',
        'test-output/mobile-api-functional',
      ],
      env
    );
  } finally {
    stopApi();
  }
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
