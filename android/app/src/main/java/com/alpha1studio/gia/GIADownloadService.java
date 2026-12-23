package com.alpha1studio.gia;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.util.Log;

import androidx.core.app.NotificationCompat;

/**
 * Foreground service for model downloads. The actual byte transfer stays in
 * the WebView so Transformers.js sees the same Cache API it always has; this
 * service keeps the process alive with a partial wake lock and exposes progress
 * in the notification while GIA is backgrounded.
 *
 * It is a resilience/visibility layer, not a different network stack: if the
 * WebView renderer is frozen by the OEM, the download pauses and ModelStore's
 * manifest resumes the missing files when the app comes back.
 */
public class GIADownloadService extends Service {

    private static final String TAG = "GIADownloadService";
    private static final String CHANNEL_ID = "gia-model-downloads";
    private static final int NOTIFICATION_ID = 2301;
    private static final String ACTION_STOP = "com.alpha1studio.gia.STOP_DOWNLOAD";

    private static volatile GIADownloadService instance;

    private PowerManager.WakeLock wakeLock;
    private String modelId = "";
    private String label = "GIA model";
    private int total = 0;
    private int done = 0;

    public static synchronized void start(Context context, String modelId, String label, int total) {
        Intent intent = new Intent(context, GIADownloadService.class)
                .setAction(ACTION_START)
                .putExtra("modelId", modelId == null ? "" : modelId)
                .putExtra("label", label == null ? "GIA model" : label)
                .putExtra("total", Math.max(0, total));
        context.startForegroundService(intent);
    }

    public static synchronized void updateProgress(Context context, int loaded, int total, String file) {
        GIADownloadService service = instance;
        if (service != null) service.render(loaded, total, file);
    }

    public static synchronized void complete(Context context, int total) {
        GIADownloadService service = instance;
        if (service != null) {
            service.render(total, total, "");
            service.showDone("Download complete", total + " bytes ready");
            service.stopForeground(Service.STOP_FOREGROUND_REMOVE);
            service.stopSelf();
        }
    }

    public static synchronized void fail(Context context, String message) {
        GIADownloadService service = instance;
        if (service != null) {
            service.showError("Download failed", message == null ? "Tap GIA to retry." : message);
            service.stopForeground(Service.STOP_FOREGROUND_REMOVE);
            service.stopSelf();
        }
    }

    public static synchronized void stop(Context context) {
        context.stopService(new Intent(context, GIADownloadService.class));
    }

    private static final String ACTION_START = "com.alpha1studio.gia.START_DOWNLOAD";

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        createChannel();
        acquireWakeLock();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopForeground(Service.STOP_FOREGROUND_REMOVE);
            stopSelf();
            return START_NOT_STICKY;
        }
        modelId = intent != null ? intent.getStringExtra("modelId") : "";
        label = intent != null && intent.getStringExtra("label") != null ? intent.getStringExtra("label") : "GIA model";
        total = intent != null ? intent.getIntExtra("total", 0) : 0;
        done = 0;
        int foregroundType = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                ? ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
                : 0;
        startForeground(NOTIFICATION_ID, buildNotification("Preparing download", 0, total, ""), foregroundType);
        Log.i(TAG, "Download foreground started for " + modelId + " (" + total + " bytes)");
        return START_NOT_STICKY;
    }

    private void acquireWakeLock() {
        if (wakeLock != null) return;
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        if (pm == null) return;
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "GIA:DownloadService");
        wakeLock.setReferenceCounted(false);
        wakeLock.acquire(30 * 60 * 1000L);
    }

    private void releaseWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        wakeLock = null;
    }

    private void createChannel() {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID, "Model downloads", NotificationManager.IMPORTANCE_LOW);
            channel.setDescription("Progress for GIA on-device model downloads.");
            channel.setShowBadge(false);
            nm.createNotificationChannel(channel);
        }
    }

    private Notification buildNotification(String title, int done, int total, String file) {
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.stat_sys_download)
                .setContentTitle(title)
                .setContentText(file != null && !file.isEmpty() ? file : label)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setSilent(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setContentIntent(openAppIntent());
        if (total > 0) {
            builder.setProgress(100, (int) Math.max(0, Math.min(100, done * 100 / total)), false);
        } else {
            builder.setProgress(0, 0, true);
        }
        return builder.build();
    }

    private void render(int loaded, int total, String file) {
        this.total = Math.max(this.total, total);
        this.done = Math.max(this.done, loaded);
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm == null) return;
        String title = "Downloading " + label;
        if (total > 0) {
            int percent = Math.max(0, Math.min(100, done * 100 / total));
            title += " · " + percent + "%";
        }
        try {
            nm.notify(NOTIFICATION_ID, buildNotification(title, done, total, file));
        } catch (Exception e) {
            Log.w(TAG, "Could not update download notification", e);
        }
    }

    private void showDone(String title, String text) {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm == null) return;
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.stat_sys_download_done)
                .setContentTitle(title)
                .setContentText(text)
                .setOngoing(false)
                .setOnlyAlertOnce(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setContentIntent(openAppIntent());
        nm.notify(NOTIFICATION_ID + 1, builder.build());
    }

    private void showError(String title, String text) {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm == null) return;
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.stat_sys_download)
                .setContentTitle(title)
                .setContentText(text)
                .setOngoing(false)
                .setOnlyAlertOnce(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setContentIntent(openAppIntent());
        nm.notify(NOTIFICATION_ID + 2, builder.build());
    }

    private PendingIntent openAppIntent() {
        Intent intent = new Intent(this, MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(this, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onDestroy() {
        instance = null;
        releaseWakeLock();
        super.onDestroy();
    }
}
