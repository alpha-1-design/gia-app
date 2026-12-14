import type { NativeCalendarEvent } from '../NativeCalendarService';

/**
 * issue #12: pure decision layer for calendar nudges, so the logic can be
 * tested without a device. GIA nudges once per event, only in the half hour
 * before it starts, and never repeats a nudge within a day.
 */
export interface CalendarNudge {
  event: NativeCalendarEvent;
  minutesAway: number;
}

const DAY_MS = 86400000;

export function findNudgeCandidates(
  events: NativeCalendarEvent[],
  now: number,
  alreadyNotified: Map<string, number>,
  windowMs = 30 * 60000,
): CalendarNudge[] {
  for (const [id, at] of alreadyNotified) {
    if (now - at > DAY_MS) alreadyNotified.delete(id);
  }
  return events
    .filter(event => !event.allDay && !alreadyNotified.has(event.id))
    .map(event => ({ event, delta: event.start - now }))
    .filter(({ delta }) => delta > 0 && delta <= windowMs)
    .sort((a, b) => a.delta - b.delta)
    .map(({ event, delta }) => ({ event, minutesAway: Math.max(1, Math.round(delta / 60000)) }));
}

export function notificationIdFor(eventId: string): number {
  let hash = 0;
  for (let i = 0; i < eventId.length; i++) hash = (hash * 31 + eventId.charCodeAt(i)) | 0;
  return 700000 + Math.abs(hash % 200000);
}
