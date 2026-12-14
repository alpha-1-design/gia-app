import { z } from 'zod';
import { isNativePlatform } from '../../utils/helpers';
import nativeCalendarService from '../NativeCalendarService';
import type { Tool } from './types';

const status: Tool = {
  id: 'calendar_device_status',
  name: 'calendar_device_status',
  description: 'Check whether GIA can read the device calendar. On web this is unavailable; on Android it requires the calendar permission.',
  execute: async () => {
    const available = isNativePlatform() && nativeCalendarService.isAvailable();
    return {
      success: true,
      content: available
        ? 'Device calendar access is available. Use calendar_device_list and calendar_device_create.'
        : 'Device calendar access is unavailable here. It needs the GIA Android app; Google Calendar tools still work.',
    };
  },
};

const list: Tool = {
  id: 'calendar_device_list',
  name: 'calendar_device_list',
  description: 'List upcoming events from the device calendar (Android only). Returns titles, start and end times, and descriptions.',
  schema: {
    type: 'object',
    properties: {
      windowDays: { type: 'number', description: 'How many days ahead to look (1-30, default 7)' },
    },
  },
  execute: async (args) => {
    if (!isNativePlatform()) return { success: false, content: '', error: 'Device calendar access requires the GIA Android app.' };
    const parsed = z.object({ windowDays: z.number().min(1).max(30).optional().default(7) }).safeParse(args);
    if (!parsed.success) return { success: false, content: '', error: parsed.error.issues.map(i => i.message).join(', ') };
    try {
      const events = await nativeCalendarService.listEvents(parsed.data.windowDays);
      if (events.length === 0) return { success: true, content: 'No upcoming events on this device.' };
      return {
        success: true,
        content: `## Upcoming events (${events.length})\n\n` + events.map(e => {
          const start = new Date(e.start).toLocaleString();
          const end = e.end ? ` – ${new Date(e.end).toLocaleString()}` : '';
          return `- **${e.title}** — ${start}${end}${e.description ? `\n  ${e.description}` : ''}`;
        }).join('\n'),
      };
    } catch (error) {
      return { success: false, content: '', error: error instanceof Error ? error.message : String(error) };
    }
  },
};

const create: Tool = {
  id: 'calendar_device_create',
  name: 'calendar_device_create',
  description: 'Create an event on the device calendar (Android only). Times are ISO 8601 strings.',
  schema: {
    type: 'object',
    properties: {
      title: { type: 'string', description: 'Event title' },
      start: { type: 'string', description: 'ISO 8601 start time' },
      end: { type: 'string', description: 'ISO 8601 end time (default: one hour after start)' },
      description: { type: 'string', description: 'Optional notes' },
    },
    required: ['title', 'start'],
  },
  execute: async (args) => {
    if (!isNativePlatform()) return { success: false, content: '', error: 'Device calendar access requires the GIA Android app.' };
    const parsed = z.object({
      title: z.string().trim().min(1).max(200),
      start: z.string().refine(v => !isNaN(Date.parse(v)), 'start must be an ISO 8601 date'),
      end: z.string().refine(v => !isNaN(Date.parse(v)), 'end must be an ISO 8601 date').optional(),
      description: z.string().max(2000).optional(),
    }).safeParse(args);
    if (!parsed.success) return { success: false, content: '', error: parsed.error.issues.map(i => i.message).join(', ') };
    const start = Date.parse(parsed.data.start);
    const end = parsed.data.end ? Date.parse(parsed.data.end) : start + 3600000;
    if (end <= start) return { success: false, content: '', error: 'end must be after start' };
    try {
      const result = await nativeCalendarService.createEvent({
        title: parsed.data.title, start, end, description: parsed.data.description,
      });
      return { success: result.success, content: result.success ? `Created "${parsed.data.title}" on the device calendar.` : '', error: result.success ? undefined : 'The calendar did not create the event.' };
    } catch (error) {
      return { success: false, content: '', error: error instanceof Error ? error.message : String(error) };
    }
  },
};

export const nativeCalendarTools: Tool[] = [status, list, create];
