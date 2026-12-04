import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { createTRPCProxyClient, httpBatchLink } from '@trpc/client';
import superjson from 'superjson';
import type { AppRouter } from '../server/routers';
import { createNew } from '../shared/careerEngine';

// Creates uniquely named smoke-test accounts. It never alters an existing
// account, prints passwords/cookies, or deletes user data. Current sessions are
// revoked after the checks. Repeat cases belong in mocked unit tests.
const base = process.env.SMOKE_BASE_URL || 'http://127.0.0.1:3000';
const liveAI = process.argv.includes('--live-ai');
function client() {
  let cookie = '';
  const api = createTRPCProxyClient<AppRouter>({ links: [httpBatchLink({
    url: `${base}/api/trpc`, transformer: superjson,
    headers: () => ({ 'X-CareerTwin-Client': 'web', ...(cookie ? { Cookie: cookie } : {}) }),
    async fetch(input, init) {
      const response = await fetch(input, init);
      const setCookie = response.headers.get('set-cookie');
      if (setCookie?.startsWith('careertwin_session=')) {
        cookie = setCookie.split(';')[0];
        if (cookie === 'careertwin_session=') cookie = '';
      }
      return response;
    },
  })] });
  return { api, cookie: () => cookie };
}
const first = client();
const second = client();
const guest = client();
const suffix = randomUUID();
const emailA = `smoke-a-${suffix}@example.com`;
const emailB = `smoke-b-${suffix}@example.com`;
const password = randomBytes(30).toString('base64url');
let registeredA = false;
let registeredB = false;
try {
  assert.equal(await guest.api.auth.me.query(), null);
  console.log('PASS: logged-out identity is null');
  const a = await first.api.auth.register.mutate({ name: 'CareerTwin smoke fixture A', email: emailA, password });
  registeredA = true;
  const b = await second.api.auth.register.mutate({ name: 'CareerTwin smoke fixture B', email: emailB, password });
  registeredB = true;
  assert.notEqual(a.user.id, b.user.id);
  assert.equal(a.user.role, 'user');
  assert.ok(first.cookie().startsWith('careertwin_session='));
  assert.equal((await first.api.auth.me.query())?.id, a.user.id);
  assert.equal((await second.api.auth.me.query())?.id, b.user.id);
  assert.equal(JSON.stringify(a).includes(password), false);
  assert.equal(JSON.stringify(a).includes('passwordHash'), false);
  console.log('PASS: real registration, cookie sessions, safe ordinary-user identities');
  assert.equal(await second.api.career.load.query({ viewerId: b.user.id }), null);
  const state = createNew({ name: 'Smoke fixture A', college: '', degree: '', year: '', branch: '', target: 'AI/ML Engineer', careers: ['AI/ML Engineer'], interests: [], dailyHours: 1, learningStyle: 'Hands-on', environment: '', location: '', internship: '' }, []);
  await first.api.career.save.mutate({ state });
  assert.equal((await first.api.career.load.query({ viewerId: a.user.id }))?.profile.name, state.profile.name);
  assert.equal(await second.api.career.load.query({ viewerId: b.user.id }), null);
  await assert.rejects(second.api.career.load.query({ viewerId: a.user.id }));
  await assert.rejects(guest.api.career.save.mutate({ state }));
  console.log('PASS: persistent private state and cross-account/anonymous access rejected');
  const guestAdvice = await guest.api.career.mentor.mutate({ state, question: 'What should I learn next?' });
  assert.equal(guestAdvice.source, 'fallback');
  console.log('PASS: anonymous mentor returns disclosed non-paid fallback');
  if (liveAI) {
    const answer = await first.api.career.mentor.mutate({ state, question: 'Give one concise first step for learning Python today; I have one hour.', history: [] });
    assert.equal(answer.source, 'ai', 'Live AI did not produce an AI-sourced response');
    assert.ok(answer.text.trim().length > 20);
    console.log('PASS: one small backend live AI response; credentials not printed');
  }
  const sessionCookie = first.cookie();
  await first.api.auth.logout.mutate();
  assert.equal(await first.api.auth.me.query(), null);
  const replay = await fetch(`${base}/api/trpc/auth.me`, { headers: { Cookie: sessionCookie } });
  assert.equal(replay.status, 200);
  const replayBody = await replay.text();
  assert.ok(replayBody.includes('"json":null'));
  const login = await first.api.auth.login.mutate({ email: emailA.toUpperCase(), password });
  assert.equal(login.user.id, a.user.id);
  await assert.rejects(guest.api.auth.login.mutate({ email: emailA, password: 'not-the-right-password' }));
  console.log('PASS: logout revokes session, replay fails, normalized login works, wrong password rejected');
  const csrf = await fetch(`${base}/api/trpc/auth.login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ json: { email: emailA, password } }) });
  assert.equal(csrf.status, 403);
  console.log('PASS: browser mutation without the custom CSRF header rejected');
  console.log('Account HTTP integration checks passed. Smoke fixtures are uniquely labeled and sessions revoked in cleanup.');
} finally {
  if (registeredA) await first.api.auth.logout.mutate().catch(() => {});
  if (registeredB) await second.api.auth.logout.mutate().catch(() => {});
}
