import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const base = process.env.ADMIN_API_TEST_URL || 'http://localhost:4444';
const TINY_JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/aAAgBAQABPxD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAABAAEDAREAAhEBAxEB/8QABkEAAwEAAAAAAAAAAAAAAAAAAAUG/8QAIRADAQEBAAEBAQEAAAAAAAAAAAAAAAAABhESITH/2gAIAQEAAT8Q1hJT/9k=',
  'base64'
);

function loadDotEnv() {
  const candidates = [
    process.env.ADMIN_API_TEST_ENV,
    join(root, '.env'),
  ].filter(Boolean);
  for (const envPath of candidates) {
    if (!existsSync(envPath)) continue;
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
    return envPath;
  }
  return null;
}

function firstAllowedOrigin() {
  if (process.env.STAFF_TEST_ORIGIN) return process.env.STAFF_TEST_ORIGIN;
  const allowed = (process.env.STAFF_ALLOWED_ORIGINS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return allowed[0] || 'http://localhost:4000';
}

function jpegOfSize(bytes) {
  if (bytes <= TINY_JPEG.length) return TINY_JPEG;
  return Buffer.concat([
    TINY_JPEG.subarray(0, TINY_JPEG.length - 2),
    Buffer.alloc(bytes - TINY_JPEG.length, 0),
    TINY_JPEG.subarray(TINY_JPEG.length - 2),
  ]);
}

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      ...options,
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else
        reject(
          new Error(
            `${command} ${args.join(' ')} exited with ${code}: ${stderr || stdout}`
          )
        );
    });
  });
}

async function resolveOtp(db, accountId) {
  const challenge = await db.staffMfaChallenge.findFirst({
    where: { accountId, usedAt: null },
    orderBy: { createdAt: 'desc' },
  });
  assert(challenge, 'MFA challenge missing');
  const pepper = process.env.STAFF_MFA_PEPPER || 'dev-only-staff-mfa-pepper';
  for (let i = 0; i < 1_000_000; i++) {
    const code = String(i).padStart(6, '0');
    if (
      createHmac('sha256', pepper).update(code).digest('hex') ===
      challenge.otpHash
    ) {
      return code;
    }
  }
  throw new Error('Unable to resolve MFA OTP from hash');
}

async function request(path, { method = 'GET', body, session, origin, form } = {}) {
  const headers = { Origin: origin };
  if (session) {
    headers.Cookie = session.cookie;
    if (method !== 'GET') headers['X-CSRF-Token'] = session.csrfToken;
  }
  let payload;
  if (form) {
    payload = form;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const response = await fetch(`${base}/api${path}`, {
    method,
    headers,
    body: payload,
  });
  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: response.status, data, headers: response.headers };
}

async function login(db, origin) {
  const challenge = await request('/auth/login', {
    method: 'POST',
    origin,
    body: {
      email: process.env.STAFF_BOOTSTRAP_EMAIL,
      password: process.env.STAFF_BOOTSTRAP_PASSWORD,
    },
  });
  assert.ok(
    challenge.status === 200 || challenge.status === 201,
    `login challenge: unexpected HTTP ${challenge.status}${
      challenge.data?.message ? ` (${challenge.data.message})` : ''
    }`
  );
  let cookieHeader;
  let csrfToken = challenge.data?.csrfToken;
  if (challenge.data?.mfaRequired) {
    const account = await db.staffAccount.findUnique({
      where: { email: process.env.STAFF_BOOTSTRAP_EMAIL },
    });
    assert(account, 'Bootstrap staff account missing');
    const code = await resolveOtp(db, account.id);
    const verified = await request('/auth/mfa/verify', {
      method: 'POST',
      origin,
      body: { mfaToken: challenge.data.mfaToken, code, rememberMe: true },
    });
    assert.ok(
      verified.status === 200 || verified.status === 201,
      `mfa verify: unexpected HTTP ${verified.status}`
    );
    cookieHeader = verified.headers
      .getSetCookie()
      .find((value) => value.startsWith('staff_session='));
    csrfToken = verified.data?.csrfToken;
  } else {
    cookieHeader = challenge.headers
      .getSetCookie()
      .find((value) => value.startsWith('staff_session='));
  }
  assert(cookieHeader, 'Session cookie missing after login');
  if (!csrfToken) {
    const me = await request('/auth/me', {
      origin,
      session: { cookie: cookieHeader.split(';')[0], csrfToken: '' },
    });
    csrfToken = me.data?.csrfToken;
  }
  assert(csrfToken, 'CSRF token missing after login');
  return {
    cookie: cookieHeader.split(';')[0],
    csrfToken,
  };
}

function modelForm(tag, files = []) {
  const form = new FormData();
  form.set('englishName', `${tag} EN`);
  form.set('arabicName', `${tag} AR`);
  form.set('hindiName', `${tag} HI`);
  form.set('urduName', `${tag} UR`);
  form.set('bengaliName', `${tag} BN`);
  form.set('category', 'men');
  for (const file of files) {
    form.append('files', new Blob([file.bytes], { type: 'image/jpeg' }), file.name);
  }
  return form;
}

function imageForm(file) {
  const form = new FormData();
  form.append('files', new Blob([file.bytes], { type: 'image/jpeg' }), file.name);
  return form;
}

async function testNginxConfigAndBodyLimit() {
  const nginx = readFileSync(
    join(root, 'apps/tadil-admin-web-client/nginx.conf'),
    'utf8'
  );
  const apiLocation = nginx.split('location /api/')[1]?.split('location ')[0] || '';
  assert.match(
    apiLocation,
    /client_max_body_size\s+32m;/,
    'dashboard /api/ must allow 32m uploads'
  );

  try {
    await run('docker', ['info']);
  } catch {
    console.log('skip nginx live body-size check: docker unavailable');
    return;
  }

  const received = [];
  const upstream = createServer((req, res) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      received.push(Buffer.concat(chunks).length);
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    });
  });
  await new Promise((resolve) => upstream.listen(0, '0.0.0.0', resolve));
  const upstreamPort = upstream.address().port;
  const dir = mkdtempSync(join(tmpdir(), 'tadil-nginx-'));
  const confPath = join(dir, 'default.conf');
  writeFileSync(
    confPath,
    `server {
    listen 80;
    location /api/ {
        client_max_body_size 32m;
        proxy_pass http://host.docker.internal:${upstreamPort};
        proxy_http_version 1.1;
    }
}
`
  );

  const container = `tadil-nginx-upload-${randomBytes(4).toString('hex')}`;
  try {
    await run('docker', [
      'run',
      '-d',
      '--rm',
      '--name',
      container,
      '--add-host=host.docker.internal:host-gateway',
      '-p',
      '18080:80',
      '-v',
      `${confPath}:/etc/nginx/conf.d/default.conf:ro`,
      'nginx:alpine',
    ]);
    await new Promise((resolve) => setTimeout(resolve, 800));

    const under = await fetch('http://127.0.0.1:18080/api/models/create', {
      method: 'POST',
      body: jpegOfSize(2 * 1024 * 1024),
    });
    assert.equal(under.status, 200, '2 MB upload should pass the 32m nginx limit');

    const over = await fetch('http://127.0.0.1:18080/api/models/create', {
      method: 'POST',
      body: jpegOfSize(33 * 1024 * 1024),
    });
    assert.equal(over.status, 413, '33 MB upload should be rejected by nginx');
    assert.ok(received[0] >= 2 * 1024 * 1024, '2 MB body should reach the upstream');
  } finally {
    await run('docker', ['rm', '-f', container]).catch(() => undefined);
    upstream.close();
  }
}

async function testAdminCatalogUploadApi() {
  const apiHost = new URL(base).hostname;
  assert.ok(
    ['localhost', '127.0.0.1'].includes(apiHost),
    'Functional admin upload tests require a local API'
  );
  assert(
    process.env.STAFF_BOOTSTRAP_EMAIL && process.env.STAFF_BOOTSTRAP_PASSWORD,
    'Bootstrap credentials are required'
  );
  assert(process.env.TADIL_DB, 'TADIL_DB is required to resolve the MFA OTP');
  const database = new URL(process.env.TADIL_DB);
  assert.ok(
    ['localhost', '127.0.0.1'].includes(database.hostname),
    'Functional admin upload tests require a local PostgreSQL database'
  );

  const origin = firstAllowedOrigin();
  const db = new PrismaClient();
  const tag = `upload-fn-${randomBytes(4).toString('hex')}`;
  const createdIds = [];
  let session;
  try {
    session = await login(db, origin);

    const created = await request('/models/create', {
      method: 'POST',
      origin,
      session,
      form: modelForm(tag),
    });
    assert.equal(created.status, 201, 'create without files should return 201');
    assert.equal(typeof created.data?.id, 'string', 'create should return the model id');
    createdIds.push(created.data.id);

    const emptyImages = await request(`/models/${created.data.id}/images`, {
      origin,
      session,
    });
    assert.equal(emptyImages.status, 200);
    assert.equal(emptyImages.data.length, 0, 'create without files should store no images');

    for (const name of ['front.jpg', 'back.jpg']) {
      const added = await request(`/models/${created.data.id}/images/add`, {
        method: 'POST',
        origin,
        session,
        form: imageForm({ name, bytes: TINY_JPEG }),
      });
      assert.equal(added.status, 201, `${name} should upload on its own request`);
    }

    const afterSequential = await request(`/models/${created.data.id}/images`, {
      origin,
      session,
    });
    assert.equal(afterSequential.status, 200);
    assert.equal(
      afterSequential.data.length,
      2,
      'two sequential uploads should store two images'
    );

    const large = await request(`/models/${created.data.id}/images/add`, {
      method: 'POST',
      origin,
      session,
      form: imageForm({
        name: 'phone.jpg',
        bytes: jpegOfSize(1_200_000),
      }),
    });
    assert.equal(
      large.status,
      201,
      'a 1.2 MB catalog photo should be accepted by the API'
    );

    const afterLarge = await request(`/models/${created.data.id}/images`, {
      origin,
      session,
    });
    assert.equal(afterLarge.data.length, 3);

    const withFile = await request('/models/create', {
      method: 'POST',
      origin,
      session,
      form: modelForm(`${tag}-file`, [{ name: 'create.jpg', bytes: TINY_JPEG }]),
    });
    assert.equal(withFile.status, 201);
    assert.equal(typeof withFile.data?.id, 'string');
    createdIds.push(withFile.data.id);
    const createdImages = await request(`/models/${withFile.data.id}/images`, {
      origin,
      session,
    });
    assert.equal(
      createdImages.data.length,
      1,
      'create can still attach files sent with the model'
    );
  } finally {
    try {
      if (session) {
        for (const id of createdIds) {
          await request(`/models/${id}/delete`, {
            method: 'DELETE',
            origin,
            session,
          });
        }
      }
    } catch (cleanupError) {
      console.error('cleanup failed', cleanupError);
    }
    await db.$disconnect();
  }
}

async function main() {
  loadDotEnv();
  await testNginxConfigAndBodyLimit();
  await testAdminCatalogUploadApi();
  console.log('admin catalog upload functional tests passed');
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
