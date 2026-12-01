import '../src/config/env';
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';

let server: http.Server | undefined;
let baseUrl = '';

test.before(async () => {
  await prisma.$connect();
  const app = createApp();
  server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

test.after(async () => {
  const activeServer = server;
  if (activeServer) {
    await new Promise<void>((resolve, reject) => {
      activeServer.close((error) => (error ? reject(error) : resolve()));
    });
  }
  await prisma.$disconnect();
});

test('GET /api/health returns ok', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  const data = (await res.json()) as { status: string };
  assert.equal(data.status, 'ok');
});

test('GET /api/mps returns seeded 18th Lok Sabha & Rajya Sabha MPs', async () => {
  const res = await fetch(`${baseUrl}/api/mps?limit=10`);
  assert.equal(res.status, 200);
  const data = (await res.json()) as { items: unknown[]; pagination: { total: number } };
  assert.ok(data.pagination.total > 500, `Expected >500 MPs, got ${data.pagination.total}`);
  assert.equal(data.items.length, 10);
});

test('GET /api/seating/LOK_SABHA returns 543 illustrative seats', async () => {
  const res = await fetch(`${baseUrl}/api/seating/LOK_SABHA`);
  assert.equal(res.status, 200);
  const data = (await res.json()) as { meta: { totalSeats: number; isIllustrativeLayout: boolean } };
  assert.equal(data.meta.totalSeats, 543);
  assert.equal(data.meta.isIllustrativeLayout, true);
});

test('POST /api/live/LOK_SABHA/demo/trigger supports UNKNOWN_SPEAKER without seat highlight', async () => {
  const res = await fetch(`${baseUrl}/api/live/LOK_SABHA/demo/trigger`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'UNKNOWN_SPEAKER' }),
  });
  assert.equal(res.status, 200);
  const data = (await res.json()) as { liveState: { currentSpeaker: { isUnknownSpeaker: boolean; fullName: string } } };
  assert.equal(data.liveState.currentSpeaker.isUnknownSpeaker, true);
  assert.equal(data.liveState.currentSpeaker.fullName, 'UNKNOWN SPEAKER');
});

test('Admin login & protected /api/admin/overview', async () => {
  const unauth = await fetch(`${baseUrl}/api/admin/overview`);
  assert.equal(unauth.status, 401);

  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@makkalavai.gov.in', password: 'Makkalavai@2026' }),
  });
  assert.equal(loginRes.status, 200);
  const { token } = (await loginRes.json()) as { token: string };

  const adminRes = await fetch(`${baseUrl}/api/admin/overview`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(adminRes.status, 200);
});
