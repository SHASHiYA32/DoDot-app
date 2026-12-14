import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import * as c from '../src/lib/crypto.ts';
import { todoStats } from '../src/lib/stats.ts';

const random = (n) => new Uint8Array(randomBytes(n));

test('PIN and recovery code both open the same diary key', async () => {
  const v = await c.createVault('482913', 'u1', random);
  assert.deepEqual(await c.unlockWithPasscode(v.record, '482913', 'u1'), v.dek);
  assert.deepEqual(c.unlockWithRecovery(v.record, v.recoveryCode.toLowerCase(), 'u1'), v.dek);
  await assert.rejects(c.unlockWithPasscode(v.record, '482914', 'u1'));
  await assert.rejects(c.unlockWithPasscode(v.record, '482913', 'u2'));
});

test('entries are unreadable, tamper-proof and tied to their record', () => {
  const key = random(32);
  const box = c.sealJson(key, { body: 'secret ආයුබෝවන්' }, 'entry:u1:a', random);
  assert.equal(c.openJson(key, box, 'entry:u1:a').body, 'secret ආයුබෝවන්');
  assert.throws(() => c.openJson(key, box, 'entry:u1:b'));
  assert.throws(() => c.openJson(random(32), box, 'entry:u1:a'));
  const bytes = Buffer.from(box, 'base64'); bytes[30] ^= 1;
  assert.throws(() => c.openJson(key, bytes.toString('base64'), 'entry:u1:a'));
});

test('weak PINs are rejected', () => {
  for (const p of ['1234', '111111', '123456', '654321', 'short']) assert.ok(c.passcodeProblem(p), p);
  for (const p of ['482913', 'my long password']) assert.equal(c.passcodeProblem(p), null, p);
});

test('task stats and streak', () => {
  const at = (d) => new Date(2026, 11, d, 10).toISOString();
  const t = (done, day) => ({ done, completed_at: day ? at(day) : null });
  const s = todoStats([t(true, 14), t(true, 13), t(true, 12), t(true, 10), t(false)], new Date(2026, 11, 14, 18));
  assert.deepEqual([s.total, s.done, s.open, s.percent, s.today, s.streak], [5, 4, 1, 80, 1, 3]);
});
