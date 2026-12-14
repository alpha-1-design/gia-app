package com.alpha1studio.gia;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.provider.CalendarContract;
import android.util.Log;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.TimeZone;

/**
 * GIACalendarPlugin - reads and writes the device's own calendar through
 * CalendarContract. The existing calendar tools only talk to Google Calendar
 * via OAuth, so GIA had no access to locally stored events (issue #12).
 */
@CapacitorPlugin(
    name = "GIACalendar",
    permissions = {
        @Permission(strings = {Manifest.permission.READ_CALENDAR}, alias = "calendarRead"),
        @Permission(strings = {Manifest.permission.WRITE_CALENDAR}, alias = "calendarWrite")
    }
)
public class GIACalendarPlugin extends Plugin {

    private static final String TAG = "GIACalendar";
    private static final String[] EVENT_PROJECTION = {
        CalendarContract.Events._ID,
        CalendarContract.Events.TITLE,
        CalendarContract.Events.DTSTART,
        CalendarContract.Events.DTEND,
        CalendarContract.Events.ALL_DAY,
        CalendarContract.Events.EVENT_TIMEZONE,
        CalendarContract.Events.DESCRIPTION
    };

    private boolean isGranted(String permission) {
        return ContextCompat.checkSelfPermission(getContext(), permission) == PackageManager.PERMISSION_GRANTED;
    }

    private void ask(PluginCall call, String alias, String action) {
        call.getData().put("_gia_calendar_action", action);
        requestPermissionForAlias(alias, call, "onCalendarPermissionResult");
    }

    @PluginMethod
    public void listEvents(PluginCall call) {
        if (!isGranted(Manifest.permission.READ_CALENDAR)) {
            ask(call, "calendarRead", "list");
            return;
        }
        listEventsNow(call);
    }

    @PluginMethod
    public void createEvent(PluginCall call) {
        if (!isGranted(Manifest.permission.WRITE_CALENDAR)) {
            ask(call, "calendarWrite", "create");
            return;
        }
        createEventNow(call);
    }

    @PermissionCallback
    private void onCalendarPermissionResult(PluginCall call) {
        if (call == null) return;
        String action = call.getString("_gia_calendar_action", "list");
        boolean granted = "create".equals(action)
            ? isGranted(Manifest.permission.WRITE_CALENDAR)
            : isGranted(Manifest.permission.READ_CALENDAR);
        if (!granted) {
            call.reject("Calendar permission was not granted");
            return;
        }
        if ("create".equals(action)) createEventNow(call);
        else listEventsNow(call);
    }

    private void listEventsNow(PluginCall call) {
        long now = System.currentTimeMillis();
        Long windowDays = call.getLong("windowDays");
        long end = now + (windowDays == null ? 7L : windowDays) * 86400000L;
        ContentResolver resolver = getContext().getContentResolver();
        JSArray events = new JSArray();
        Cursor cursor = null;
        try {
            cursor = resolver.query(
                CalendarContract.Events.CONTENT_URI,
                EVENT_PROJECTION,
                CalendarContract.Events.DTSTART + " >= ? AND " + CalendarContract.Events.DTSTART + " <= ?",
                new String[]{String.valueOf(now), String.valueOf(end)},
                CalendarContract.Events.DTSTART + " ASC LIMIT 50"
            );
            if (cursor != null) {
                while (cursor.moveToNext()) {
                    JSObject event = new JSObject();
                    event.put("id", cursor.getString(0));
                    event.put("title", cursor.getString(1));
                    event.put("start", cursor.getLong(2));
                    event.put("end", cursor.getLong(3));
                    event.put("allDay", cursor.getInt(4) != 0);
                    event.put("timezone", cursor.getString(5));
                    event.put("description", cursor.getString(6));
                    events.put(event);
                }
            }
            JSObject result = new JSObject();
            result.put("events", events);
            call.resolve(result);
        } catch (SecurityException e) {
            Log.e(TAG, "Calendar read denied: " + e.getMessage());
            call.reject("Calendar read denied: " + e.getMessage());
        } finally {
            if (cursor != null) cursor.close();
        }
    }

    private void createEventNow(PluginCall call) {
        String title = call.getString("title");
        Long start = call.getLong("start");
        Long end = call.getLong("end");
        if (title == null || title.trim().isEmpty() || start == null) {
            call.reject("A title and a start time (epoch milliseconds) are required");
            return;
        }
        long startTime = start;
        long endTime = end == null ? startTime + 3600000L : end;
        ContentResolver resolver = getContext().getContentResolver();
        Long calendarId = firstWritableCalendarId(resolver);
        if (calendarId == null) {
            call.reject("No writable calendar exists on this device — add one in the Calendar app first");
            return;
        }
        ContentValues values = new ContentValues();
        values.put(CalendarContract.Events.CALENDAR_ID, calendarId);
        values.put(CalendarContract.Events.TITLE, title);
        values.put(CalendarContract.Events.DTSTART, startTime);
        values.put(CalendarContract.Events.DTEND, endTime);
        values.put(CalendarContract.Events.EVENT_TIMEZONE, TimeZone.getDefault().getID());
        String description = call.getString("description");
        if (description != null) values.put(CalendarContract.Events.DESCRIPTION, description);
        try {
            Uri uri = resolver.insert(CalendarContract.Events.CONTENT_URI, values);
            JSObject result = new JSObject();
            result.put("uri", uri == null ? "" : uri.toString());
            result.put("success", uri != null);
            call.resolve(result);
        } catch (SecurityException e) {
            Log.e(TAG, "Calendar write denied: " + e.getMessage());
            call.reject("Calendar write denied: " + e.getMessage());
        }
    }

    private Long firstWritableCalendarId(ContentResolver resolver) {
        Cursor cursor = null;
        try {
            cursor = resolver.query(
                CalendarContract.Calendars.CONTENT_URI,
                new String[]{CalendarContract.Calendars._ID},
                CalendarContract.Calendars.CALENDAR_ACCESS_LEVEL + " >= ?",
                new String[]{String.valueOf(CalendarContract.Calendars.CAL_ACCESS_CONTRIBUTOR)},
                null
            );
            if (cursor != null && cursor.moveToFirst()) return cursor.getLong(0);
        } catch (SecurityException ignored) {
        } finally {
            if (cursor != null) cursor.close();
        }
        return null;
    }
}
