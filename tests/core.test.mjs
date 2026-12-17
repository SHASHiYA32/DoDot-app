import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import * as c from '../src/lib/crypto.ts';
import { todoStats } from '../src/lib/stats.ts';
import { applyChanges, isPermanent } from '../src/lib/sync-core.ts';
import { moodId, moodReminders, moodShare, monthGrid, streak, cleanTag } from '../src/lib/mood.ts';
import { instanceId, missingToday, planReminders, visibleTodos } from '../src/lib/routine.ts';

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

test('offline changes apply in order and do not overwrite with routine copies', () => {
  const rows = [{ id: 'a', title: 'old', done: true }];
  const out = applyChanges(rows, [
    { kind: 'upsert', table: 'todos', row: { id: 'a', done: false }, ifAbsent: true },
    { kind: 'upsert', table: 'todos', row: { id: 'b', title: 'new' } },
    { kind: 'upsert', table: 'todos', row: { id: 'b', title: 'edited' } },
    { kind: 'delete', table: 'routines', id: 'a' },
  ], 'todos');
  assert.deepEqual(out, [{ id: 'a', title: 'old', done: true }, { id: 'b', title: 'edited' }]);
  assert.ok(isPermanent('23514'));
  for (const code of ['', 'PGRST301', '42501', undefined]) assert.ok(!isPermanent(code));
});

test('routines create one task a day and plan reminders', () => {
  const now = new Date(2026, 11, 15, 5, 0); // Tuesday
  const r = { id: 'r1', user_id: 'u', title: 'Gym', details: '', priority: 1, start_minute: 360, end_minute: 420, days: [2, 4], remind: true, alarm: true, active: true, created_at: '' };
  const [t] = missingToday([r], [], now);
  assert.equal(t.id, instanceId('r1', '2026-12-15'));
  assert.match(t.id, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(missingToday([r], [t], now).length, 0);
  const plan = planReminders([t], [r], now);
  assert.equal(plan.length, 4); // 15, 17, 22, 24 December
  assert.equal(planReminders([{ ...t, done: true }], [r], now).length, 3);
  assert.equal(planReminders([{ ...t, hidden: true }], [r], now).length, 3);
  assert.equal(visibleTodos([t], new Date(2026, 11, 16)).length, 0);
});

test('mood share adds up to 100, streaks and calendar', () => {
  const now = new Date(2026, 11, 16);
  const r = (d, mood) => ({ id: d, user_id: 'u', mood_date: d, mood, created_at: '' });
  const rows = [r('2026-12-16', 0), r('2026-12-15', 0), r('2026-12-14', 1), r('2026-11-01', 4)];
  const share = moodShare(rows, 30, now);
  assert.equal(share.reduce((a, s) => a + s.percent, 0), 100);
  assert.deepEqual(share.map((s) => s.count), [2, 1, 0, 0, 0]);
  assert.equal(moodShare([], 30, now).reduce((a, s) => a + s.percent, 0), 0);
  assert.equal(streak(new Set(['2026-12-16', '2026-12-15', '2026-12-14', '2026-12-12']), now), 3);
  assert.equal(streak(new Set(['2026-12-15', '2026-12-14']), now), 2);
  assert.equal(streak(new Set(['2026-12-13']), now), 0);
  assert.match(moodId('u', '2026-12-16'), /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
  const g = monthGrid(2026, 11); // December 2026 starts on a Tuesday
  assert.deepEqual([g.length, g[0].indexOf('2026-12-01'), g.flat().filter(Boolean).length], [5, 2, 31]);
  assert.equal(moodReminders(new Set(['2026-12-16']), new Date(2026, 11, 16, 9)).length, 6);
  assert.equal(moodReminders(new Set(), new Date(2026, 11, 16, 21)).length, 6);
  assert.equal(cleanTag('#Hello World!'), 'helloworld');
  assert.equal(cleanTag('දවස #1'), 'දවස1');
});
