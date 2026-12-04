import assert from 'node:assert/strict';
import test from 'node:test';
import { getClassWindowStatus, resolveIstScheduleWindow } from './classWindow';

// Fixed IST date: 2026-11-30 17:30 IST = 2026-11-30T12:00:00.000Z
const LINK = 'https://zoom.us/j/123456789';

test('NO_LINK state when classLink is empty or null', () => {
  const res = getClassWindowStatus({
    classLink: null,
    startsAtUtc: '2026-11-30T12:00:00.000Z',
    endsAtUtc: '2026-11-30T14:00:00.000Z',
    now: new Date('2026-11-30T12:15:00.000Z'),
  });
  assert.equal(res.state, 'NO_LINK');
  assert.equal(res.label, 'No link yet');
  assert.equal(res.canJoin, false);
  assert.equal(res.linkMissing, true);
});

test('UPCOMING state shows Opens in Xh Ym before 10-minute window', () => {
  // Class starts 17:30 IST (12:00 UTC). Join opens at 17:20 IST (11:50 UTC).
  // Now is 15:05 IST (09:35 UTC) => 2h 15m before join opens.
  const res = getClassWindowStatus({
    classLink: LINK,
    startsAtUtc: '2026-11-30T12:00:00.000Z',
    endsAtUtc: '2026-11-30T14:00:00.000Z',
    now: new Date('2026-11-30T09:35:00.000Z'),
  });
  assert.equal(res.state, 'UPCOMING');
  assert.equal(res.label, 'Opens in 2h 15m');
  assert.equal(res.canJoin, false);
});

test('STARTING_SOON state enables Join Class within 10 minutes before start', () => {
  // 17:25 IST (11:55 UTC) => 5m before 17:30 IST start
  const res = getClassWindowStatus({
    classLink: LINK,
    startsAtUtc: '2026-11-30T12:00:00.000Z',
    endsAtUtc: '2026-11-30T14:00:00.000Z',
    now: new Date('2026-11-30T11:55:00.000Z'),
  });
  assert.equal(res.state, 'STARTING_SOON');
  assert.equal(res.label, 'Join Class');
  assert.equal(res.canJoin, true);
});

test('LIVE state enables Join Live Class between start and end', () => {
  // 18:15 IST (12:45 UTC) => live during 17:30..19:30 IST
  const res = getClassWindowStatus({
    classLink: LINK,
    startsAtUtc: '2026-11-30T12:00:00.000Z',
    endsAtUtc: '2026-11-30T14:00:00.000Z',
    now: new Date('2026-11-30T12:45:00.000Z'),
  });
  assert.equal(res.state, 'LIVE');
  assert.equal(res.label, 'Join Live Class');
  assert.equal(res.canJoin, true);
});

test('ENDED state disables join after class ends', () => {
  // 19:35 IST (14:05 UTC) => ended after 19:30 IST
  const res = getClassWindowStatus({
    classLink: LINK,
    startsAtUtc: '2026-11-30T12:00:00.000Z',
    endsAtUtc: '2026-11-30T14:00:00.000Z',
    now: new Date('2026-11-30T14:05:00.000Z'),
  });
  assert.equal(res.state, 'ENDED');
  assert.equal(res.label, 'Class ended');
  assert.equal(res.canJoin, false);
});

test('IST/UTC midnight crossing: 23:00 to 01:00 IST stays LIVE at 00:30 IST next day', () => {
  // 2026-12-01 00:30 IST = 2026-11-30T19:00:00.000Z
  const nowUtc = new Date('2026-11-30T19:00:00.000Z');
  const resolved = resolveIstScheduleWindow('23:00', '01:00', nowUtc);
  assert.equal(resolved.crossesMidnight, true);
  assert.equal(resolved.startsAtUtc, '2026-11-30T17:30:00.000Z'); // 23:00 IST Nov 30
  assert.equal(resolved.endsAtUtc, '2026-11-30T19:30:00.000Z');   // 01:00 IST Dec 01

  const status = getClassWindowStatus({
    classLink: LINK,
    startTime: '23:00',
    endTime: '01:00',
    now: nowUtc,
  });
  assert.equal(status.state, 'LIVE');
  assert.equal(status.label, 'Join Live Class');
  assert.equal(status.canJoin, true);
});

