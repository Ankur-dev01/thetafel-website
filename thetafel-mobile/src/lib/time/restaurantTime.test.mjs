// Unit specs for restaurant-time helpers (APP-8).
// Run: npm test  (node --test; Node strips the TypeScript types on import).
//
// Every assertion runs under several PHONE timezones, including the tester's
// India phone (Asia/Kolkata, UTC+5:30). The result must never depend on the
// phone: only on the restaurant's timezone (Europe/Amsterdam).

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  addDays,
  civilDateIn,
  daysBetween,
  formatCivilDate,
  formatDateIn,
  formatTimeIn,
  relativeDay,
  relativeMinutes,
  minutesUntil,
  restaurantTimeZone,
  restaurantToday,
  wallTimeIn,
} from './restaurantTime.ts';
import { resolveServiceGroupAt } from '../bookings/serviceGroup.ts';

const AMS = 'Europe/Amsterdam';
const PHONE_ZONES = ['Asia/Kolkata', 'America/Los_Angeles', 'Pacific/Kiritimati', 'UTC', AMS];

/** Run `fn` once per phone timezone (Node re-reads process.env.TZ on change). */
function onEveryPhone(name, fn) {
  for (const tz of PHONE_ZONES) {
    it(`${name} [phone ${tz}]`, () => {
      const prev = process.env.TZ;
      process.env.TZ = tz;
      try {
        fn();
      } finally {
        if (prev === undefined) delete process.env.TZ;
        else process.env.TZ = prev;
      }
    });
  }
}

describe('the device-test scenario (Wed 2 Dec 2026, 20:27 Amsterdam = Thu 00:57 IST)', () => {
  const now = new Date('2026-12-02T19:27:00Z');
  const lunchBooking = '2026-12-03T10:00:00Z'; // TFL-1BNM8V, 11:00 Amsterdam
  const dinnerBooking = '2026-12-04T19:00:00Z'; // TFL-0MD1E0, 20:00 Amsterdam

  onEveryPhone('restaurant today is Wed 2 Dec', () => {
    assert.equal(restaurantToday(AMS, now), '2026-12-02');
  });

  onEveryPhone('Fri 4 Dec is NOT "tomorrow"; Thu 3 Dec is', () => {
    const today = restaurantToday(AMS, now);
    assert.equal(relativeDay(civilDateIn(dinnerBooking, AMS), today), null);
    assert.equal(relativeDay(civilDateIn(lunchBooking, AMS), today), 'tomorrow');
  });

  onEveryPhone('20:00 Amsterdam is dinner, 11:00 Amsterdam is lunch (lunch+dinner window)', () => {
    const windows = [
      // A combined lunch+dinner window covering the whole service day.
      { tag_lunch: true, tag_dinner: true, tag_brunch: false, open_utc: '2026-12-04T10:00:00Z', close_utc: '2026-12-04T22:00:00Z' },
      { tag_lunch: true, tag_dinner: true, tag_brunch: false, open_utc: '2026-12-03T09:00:00Z', close_utc: '2026-12-03T22:00:00Z' },
    ];
    assert.equal(resolveServiceGroupAt(dinnerBooking, windows, wallTimeIn(dinnerBooking, AMS).hour), 'dinner');
    assert.equal(resolveServiceGroupAt(lunchBooking, windows, wallTimeIn(lunchBooking, AMS).hour), 'lunch');
  });

  onEveryPhone('times print in Amsterdam wall-clock', () => {
    assert.equal(formatTimeIn(dinnerBooking, AMS), '20:00');
    assert.equal(formatTimeIn(lunchBooking, AMS), '11:00');
  });

  it('relative time follows the app language, not the phone locale', () => {
    const mins = minutesUntil(dinnerBooking, now);
    assert.equal(relativeMinutes(mins, 'en'), 'in 48h');
    assert.equal(relativeMinutes(mins, 'nl'), 'over 48 u');
  });
});

describe('midnight boundaries', () => {
  onEveryPhone('23:59 Amsterdam is still that day; 00:00 is the next', () => {
    // 1 Dec 2026, CET (UTC+1): 23:59 local = 22:59Z, 00:00 local = 23:00Z.
    assert.equal(civilDateIn('2026-12-01T22:59:00Z', AMS), '2026-12-01');
    assert.equal(civilDateIn('2026-12-01T23:00:00Z', AMS), '2026-12-02');
  });

  onEveryPhone('IST midnight does not move the restaurant day', () => {
    // 00:30 IST on 3 Dec = 19:00Z on 2 Dec = 20:00 Amsterdam on 2 Dec.
    assert.equal(civilDateIn('2026-12-02T19:00:00Z', AMS), '2026-12-02');
  });

  onEveryPhone('00:30 Amsterdam booking lands on the new day and is not "lunch"', () => {
    const slot = '2026-12-04T23:30:00Z'; // 00:30 Sat 5 Dec Amsterdam
    assert.equal(civilDateIn(slot, AMS), '2026-12-05');
    assert.deepEqual(wallTimeIn(slot, AMS), { hour: 0, minute: 30 });
  });
});

describe('DST boundaries (Europe/Amsterdam)', () => {
  onEveryPhone('spring forward: 29 Mar 2026, 01:59Z = 03:59 CEST', () => {
    // 00:59Z = 01:59 CET, 01:00Z = 03:00 CEST (02:xx does not exist).
    assert.deepEqual(wallTimeIn('2026-03-29T00:59:00Z', AMS), { hour: 1, minute: 59 });
    assert.deepEqual(wallTimeIn('2026-03-29T01:00:00Z', AMS), { hour: 3, minute: 0 });
    assert.equal(civilDateIn('2026-03-29T21:59:00Z', AMS), '2026-03-29'); // 23:59 CEST
    assert.equal(civilDateIn('2026-03-29T22:00:00Z', AMS), '2026-03-30'); // 00:00 CEST
  });

  onEveryPhone('fall back: 25 Oct 2026, 02:30 happens twice', () => {
    assert.deepEqual(wallTimeIn('2026-10-25T00:30:00Z', AMS), { hour: 2, minute: 30 }); // CEST
    assert.deepEqual(wallTimeIn('2026-10-25T01:30:00Z', AMS), { hour: 2, minute: 30 }); // CET
    assert.equal(civilDateIn('2026-10-25T22:59:00Z', AMS), '2026-10-25'); // 23:59 CET
    assert.equal(civilDateIn('2026-10-25T23:00:00Z', AMS), '2026-10-26');
  });

  onEveryPhone('day arithmetic is unaffected by DST', () => {
    assert.equal(addDays('2026-03-28', 1), '2026-03-29');
    assert.equal(addDays('2026-03-29', 1), '2026-03-30');
    assert.equal(addDays('2026-10-25', 1), '2026-10-26');
    assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2);
    assert.equal(daysBetween('2026-10-24', '2026-10-26'), 2);
  });

  onEveryPhone('19:00 Amsterdam is dinner on both sides of DST', () => {
    const w = (o, c) => [{ tag_lunch: true, tag_dinner: true, tag_brunch: false, open_utc: o, close_utc: c }];
    // Summer (CEST, UTC+2): 19:00 local = 17:00Z
    const summer = '2026-07-01T17:00:00Z';
    assert.equal(resolveServiceGroupAt(summer, w('2026-07-01T09:00:00Z', '2026-07-01T21:00:00Z'), wallTimeIn(summer, AMS).hour), 'dinner');
    // Winter (CET, UTC+1): 19:00 local = 18:00Z
    const winter = '2026-12-01T18:00:00Z';
    assert.equal(resolveServiceGroupAt(winter, w('2026-12-01T10:00:00Z', '2026-12-01T22:00:00Z'), wallTimeIn(winter, AMS).hour), 'dinner');
    // 16:30 local in summer is still lunch.
    const lateLunch = '2026-07-01T14:30:00Z';
    assert.equal(resolveServiceGroupAt(lateLunch, w('2026-07-01T09:00:00Z', '2026-07-01T21:00:00Z'), wallTimeIn(lateLunch, AMS).hour), 'lunch');
  });
});

describe('formatting', () => {
  onEveryPhone('civil dates print the same day on every phone', () => {
    assert.equal(formatCivilDate('2026-12-04', 'en', 'long'), 'Friday 4 December');
    assert.equal(formatCivilDate('2026-12-04', 'nl', 'long'), 'vrijdag 4 december');
    assert.equal(formatCivilDate('2026-12-04', 'en', 'short'), 'Fri 4 Dec');
    assert.equal(formatCivilDate('2026-12-04', 'nl', 'short'), 'vr 4 dec');
  });

  onEveryPhone('instant → restaurant date', () => {
    // 23:30Z on 4 Dec is already Saturday in Amsterdam.
    assert.equal(formatDateIn('2026-12-04T23:30:00Z', AMS, 'en', 'short'), 'Sat 5 Dec');
  });

  it('relative minutes in both languages', () => {
    assert.equal(relativeMinutes(0, 'en'), 'now');
    assert.equal(relativeMinutes(0, 'nl'), 'nu');
    assert.equal(relativeMinutes(12, 'en'), 'in 12m');
    assert.equal(relativeMinutes(12, 'nl'), 'over 12 min');
    assert.equal(relativeMinutes(-5, 'en'), '5m ago');
    assert.equal(relativeMinutes(-180, 'nl'), '3 u geleden');
    assert.equal(relativeMinutes(NaN, 'en'), '—');
  });

  it('relativeDay', () => {
    assert.equal(relativeDay('2026-12-02', '2026-12-02'), 'today');
    assert.equal(relativeDay('2026-12-03', '2026-12-02'), 'tomorrow');
    assert.equal(relativeDay('2026-12-01', '2026-12-02'), 'yesterday');
    assert.equal(relativeDay('2027-01-01', '2026-12-31'), 'tomorrow');
    assert.equal(relativeDay('2026-12-04', '2026-12-02'), null);
  });
});

describe('restaurantTimeZone', () => {
  it('falls back to Europe/Amsterdam when the API sends none', () => {
    assert.equal(restaurantTimeZone(null), AMS);
    assert.equal(restaurantTimeZone({ restaurant: { timezone: null } }), AMS);
    assert.equal(restaurantTimeZone({ restaurant: {} }), AMS);
  });
  it('uses the restaurant timezone when present', () => {
    assert.equal(restaurantTimeZone({ restaurant: { timezone: 'Europe/London' } }), 'Europe/London');
  });
});
