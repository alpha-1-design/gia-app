/**
 * NativeCalendarService — device calendar access through the GIACalendar
 * Capacitor plugin (Android CalendarContract). The Google Calendar service
 * remains available for cloud calendars; this one works offline with events
 * the user already has on the phone.
 */

import { Capacitor, registerPlugin } from '@capacitor/core';
import { logger } from '../utils/logger';

export interface NativeCalendarEvent {
  id: string;
  title: string;
  start: number;
  end: number;
  allDay: boolean;
  timezone?: string;
  description?: string;
}

interface GiaCalendarPlugin {
  listEvents(opts: { windowDays?: number }): Promise<{ events: NativeCalendarEvent[] }>;
  createEvent(opts: { title: string; start: number; end: number; description?: string }): Promise<{ success: boolean; uri?: string }>;
}

let cachedPlugin: GiaCalendarPlugin | null | undefined;

function getPlugin(): GiaCalendarPlugin | null {
  if (cachedPlugin !== undefined) return cachedPlugin;
  try {
    if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('GIACalendar')) {
      cachedPlugin = registerPlugin<GiaCalendarPlugin>('GIACalendar');
    } else {
      cachedPlugin = null;
    }
  } catch (error) {
    logger.warn('[NativeCalendar] plugin unavailable', error);
    cachedPlugin = null;
  }
  return cachedPlugin;
}

export const nativeCalendarService = {
  isAvailable(): boolean {
    return getPlugin() !== null;
  },

  async listEvents(windowDays = 7): Promise<NativeCalendarEvent[]> {
    const plugin = getPlugin();
    if (!plugin) return [];
    try {
      const result = await plugin.listEvents({ windowDays });
      return Array.isArray(result?.events) ? result.events : [];
    } catch (error) {
      logger.warn('[NativeCalendar] listEvents failed', error);
      throw error;
    }
  },

  async createEvent(input: { title: string; start: number; end: number; description?: string }): Promise<{ success: boolean; uri?: string }> {
    const plugin = getPlugin();
    if (!plugin) throw new Error('Device calendar access requires the GIA Android app.');
    return plugin.createEvent({
      title: input.title,
      start: input.start,
      end: input.end,
      description: input.description,
    });
  },
};

export default nativeCalendarService;
