import { describe, it, expect } from 'vitest';
import { findNudgeCandidates, notificationIdFor } from '../calendarNudge';
import type { NativeCalendarEvent } from '../../NativeCalendarService';

const now = Date.parse('2026-12-13T10:00:00Z');
const event = (id: string, start: number, allDay = false): NativeCalendarEvent => ({
  id, title: `Event ${id}`, start, end: start + 3600000, allDay,
});

describe('calendar nudges (issue #12)', () => {
  it('nudges only for events starting within the next 30 minutes', () => {
    const events = [
      event('past', now - 60000),
      event('soon', now + 15 * 60000),
      event('later', now + 90 * 60000),
      event('allday', now + 5 * 60000, true),
    ];
    const candidates = findNudgeCandidates(events, now, new Map());
    expect(candidates.map(c => c.event.id)).toEqual(['soon']);
    expect(candidates[0].minutesAway).toBe(15);
  });

  it('never nudges twice for the same event, and forgets old ids', () => {
    const notified = new Map([['soon', now]]);
    expect(findNudgeCandidates([event('soon', now + 60000)], now, notified)).toEqual([]);
    notified.set('soon', now - 2 * 86400000);
    expect(findNudgeCandidates([event('soon', now + 60000)], now, notified)).toHaveLength(1);
  });

  it('uses a stable integer notification id', () => {
    expect(notificationIdFor('abc')).toBe(notificationIdFor('abc'));
    expect(Number.isInteger(notificationIdFor('abc'))).toBe(true);
  });
});
