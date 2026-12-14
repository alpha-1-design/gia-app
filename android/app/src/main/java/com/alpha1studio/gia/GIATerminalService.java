package com.alpha1studio.gia;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.res.AssetManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.system.ErrnoException;
import android.system.Os;
import android.util.Log;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.PipedInputStream;
import java.io.PipedOutputStream;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.zip.GZIPInputStream;

/**
 * GIATerminalService - Android foreground service that manages proot + Alpine
 * terminal sessions. Handles extracting proot binary and Alpine minirootfs
 * from APK assets, managing process lifecycle, and I/O piping.
 */
public class GIATerminalService extends Service {

    private static final String TAG = "GIATerminal";
    private static final String CHANNEL_ID = "gia_terminal_channel";
    private static final int NOTIFICATION_ID = 1002;
    private static final String TERMINAL_DIR = "terminal";
    private static final String PROOT_BINARY = "proot";
    private static final String ALPINE_ARCHIVE = "alpine-minirootfs.tar.gz";
    private static final String UBUNTU_ARCHIVE = "ubuntu-rootfs.tar.gz";
    private static final String ROOTFS_DIR = "rootfs";

    /**
     * Active terminal sessions. Key = session ID (UUID), Value = session info.
     */
    private static final ConcurrentHashMap<String, TerminalSession> sessions = new ConcurrentHashMap<>();

    private boolean isExtracted = false;

    /**
     * Rootfs extraction gate. Sessions started before extraction finishes would
     * run proot against an empty/missing rootfs and fail with "'/usr/bin/env'
     * not found". exec() now blocks on this latch so the very first command on
     * a fresh install waits for the (few-second) extraction to complete.
     */
    private static final CountDownLatch extractionLatch = new CountDownLatch(1);
    private static volatile boolean extractionFailed = false;

    /**
     * issue #19: the terminal service was started on every launch and only
     * ever called stopSelf() on error paths, so its foreground notification and
     * process stayed alive all day. Stop it after a quiet period instead; the
     * next command restarts it through GIATerminalPlugin.
     */
    private static final long IDLE_STOP_MS = 5 * 60 * 1000L;
    private static final Object IDLE_LOCK = new Object();
    private static Handler idleHandler;
    private static volatile GIATerminalService runningInstance;
    private static final Runnable IDLE_STOP = new Runnable() {
        @Override
        public void run() {
            // A finished session can linger in the map: spawn() only reaps it
            // on the next readOutput(), which never comes if the app was
            // backgrounded. Reap dead sessions before deciding, so one stale
            // entry cannot keep the foreground service alive forever.
            reapFinishedSessions();
            if (!sessions.isEmpty()) return;
            GIATerminalService service = runningInstance;
            if (service != null) {
                Log.i(TAG, "Terminal service idle for 5 minutes — stopping");
                service.stopSelf();
            }
        }
    };

    /** Remove sessions whose process has exited; they can no longer be used. */
    private static void reapFinishedSessions() {
        for (Map.Entry<String, TerminalSession> entry : sessions.entrySet()) {
            TerminalSession session = entry.getValue();
            if (session != null && !session.isRunning()) {
                sessions.remove(entry.getKey(), session);
                session.cleanup();
            }
        }
    }

    private static Handler idleHandler() {
        synchronized (IDLE_LOCK) {
            if (idleHandler == null) idleHandler = new Handler(Looper.getMainLooper());
            return idleHandler;
        }
    }

    /** Cancel the idle shutdown while work is running. */
    static void noteTerminalActivity() {
        idleHandler().removeCallbacks(IDLE_STOP);
    }

    /** Arm the idle timer without touching the session map. */
    private static void armIdleStop() {
        Handler handler = idleHandler();
        handler.removeCallbacks(IDLE_STOP);
        handler.postDelayed(IDLE_STOP, IDLE_STOP_MS);
    }

    /** Schedule (or re-arm) the idle shutdown when no sessions are active. */
    static void scheduleIdleStopIfIdle() {
        Handler handler = idleHandler();
        handler.removeCallbacks(IDLE_STOP);
        reapFinishedSessions();
        if (sessions.isEmpty()) handler.postDelayed(IDLE_STOP, IDLE_STOP_MS);
    }

    // -------------------------------------------------------------------------
    // Inner class representing a single terminal session
    // -------------------------------------------------------------------------
    public static class TerminalSession {
        public final String id;
        public final String command;
        public final long createdAt;
        public final Process process;
        public final PipedOutputStream stdinOut;

        private final PipedInputStream stdinIn;
        private final InputStream stdout;
        private final StringBuilder outputBuffer;
        private Thread readerThread;
        private volatile boolean done;

        TerminalSession(String id, String command, Process process,
                        PipedOutputStream stdinOut, PipedInputStream stdinIn,
                        InputStream stdout) {
            this.id = id;
            this.command = command;
            this.createdAt = System.currentTimeMillis();
            this.process = process;
            this.stdinOut = stdinOut;
            this.stdinIn = stdinIn;
            this.stdout = stdout;
            this.outputBuffer = new StringBuilder();
            this.done = false;

            // Start reader threads to drain stdout/stderr into the buffer
            this.readerThread = new Thread(() -> {
                try {
                    byte[] buf = new byte[4096];
                    int n;
                    while ((n = stdout.read(buf)) != -1) {
                        synchronized (outputBuffer) {
                            outputBuffer.append(new String(buf, 0, n));
                        }
                    }
                } catch (IOException ignored) {
                } finally {
                    synchronized (this) {
                        done = true;
                        notifyAll();
                    }
                    // issue #19: starting a session cancels the idle timer via
                    // noteTerminalActivity(). If the command finishes on its
                    // own and the app is backgrounded, nobody calls readOutput
                    // or killSession to re-arm it, and the foreground service
                    // stays up forever. Re-arm here. Use the arm-only variant:
                    // reaping now would drop output a caller has not read yet.
                    armIdleStop();
                }
            }, "term-stdout-" + id.substring(0, 8));
            readerThread.setDaemon(true);
            readerThread.start();
        }

        /**
         * Returns all output captured so far, then clears the buffer.
         */
        public String drainOutput() {
            synchronized (outputBuffer) {
                String out = outputBuffer.toString();
                outputBuffer.setLength(0);
                return out;
            }
        }

        /**
         * Blocks until the process finishes and returns the full output.
         */
        public String awaitOutput(long timeoutMs) throws InterruptedException {
            long deadline = System.currentTimeMillis() + timeoutMs;
            synchronized (this) {
                while (!done && System.currentTimeMillis() < deadline) {
                    wait(Math.max(1, deadline - System.currentTimeMillis()));
                }
            }
            return drainOutput();
        }

        /**
         * Blocks until the underlying process has actually been reaped, or the
         * grace window elapses.
         *
         * <p>Stream EOF (which flips {@code done}) and process reaping are not
         * the same event: the JVM's reaper thread can lag behind the child
         * closing its stdout by a few milliseconds. Calling
         * {@link Process#exitValue()} in that window throws
         * {@code IllegalThreadStateException("process hasn't exited")} — which
         * is exactly the failure users saw on every command. Using
         * {@link Process#waitFor(long, TimeUnit)} makes the race impossible.
         *
         * @return true if the process exited within the window
         */
        public boolean awaitExit(long timeoutMs) throws InterruptedException {
            if (!process.isAlive()) return true;
            return process.waitFor(timeoutMs, TimeUnit.MILLISECONDS);
        }

        public boolean isRunning() {
            return process.isAlive();
        }

        public int exitCode() {
            try {
                return process.exitValue();
            } catch (IllegalThreadStateException e) {
                // Process not reaped yet (or still running) — treat as no exit code.
                return -1;
            }
        }

        void cleanup() {
            if (readerThread != null) {
                readerThread.interrupt();
                readerThread = null;
            }
            try { stdinIn.close(); } catch (IOException ignored) {}
            try { stdout.close(); } catch (IOException ignored) {}
            process.destroyForcibly();
        }
    }

    // -------------------------------------------------------------------------
    // Service lifecycle
    // -------------------------------------------------------------------------
    @Override
    public void onCreate() {
        super.onCreate();
        runningInstance = this;
        createNotificationChannel();
        try {
            startForeground(NOTIFICATION_ID, buildNotification(0));
        } catch (Exception e) {
            // On API 34+, a specialUse foreground service without a declared
            // PROPERTY_SPECIAL_USE_FGS_SUBTYPE throws here and takes the whole
            // process down with it if unguarded. Log and stop cleanly instead
            // so a missing manifest property degrades to "terminal unavailable"
            // rather than crashing plugin registration for the whole app.
            Log.e(TAG, "startForeground failed in onCreate: " + e.getMessage(), e);
            stopSelf();
            return;
        }
        Log.i(TAG, "GIATerminalService created");
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        // Ensure terminal assets are extracted
        if (!isExtracted) {
            new Thread(() -> {
                try {
                    extractAssets();
                    isExtracted = true;
                    Log.i(TAG, "Terminal assets extracted successfully");
                } catch (Exception e) {
                    Log.e(TAG, "Failed to extract terminal assets", e);
                    extractionFailed = true;
                } finally {
                    extractionLatch.countDown();
                }
            }, "term-extract").start();
        } else {
            // Already extracted in this process — make sure nobody is still waiting.
            extractionLatch.countDown();
        }

        // Update notification with session count
        Notification notification = buildNotification(sessions.size());
        try {
            startForeground(NOTIFICATION_ID, notification);
        } catch (SecurityException e) {
            Log.e(TAG, "startForeground failed: " + e.getMessage());
            stopSelf();
            return START_NOT_STICKY;
        }

        if (sessions.isEmpty()) {
            scheduleIdleStopIfIdle();
        } else {
            noteTerminalActivity();
        }

        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        runningInstance = null;
        idleHandler().removeCallbacks(IDLE_STOP);
        // Kill all active sessions
        for (Map.Entry<String, TerminalSession> entry : sessions.entrySet()) {
            try {
                entry.getValue().cleanup();
            } catch (Exception e) {
                Log.w(TAG, "Error cleaning up session " + entry.getKey(), e);
            }
        }
        sessions.clear();
        Log.i(TAG, "GIATerminalService destroyed");
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    // -------------------------------------------------------------------------
    // Asset extraction (proot binary + Alpine minirootfs)
    // -------------------------------------------------------------------------
    void extractAssets() throws IOException {
        File terminalDir = getTerminalDir();
        if (!terminalDir.exists()) {
            terminalDir.mkdirs();
        }

        AssetManager am = getAssets();

        // Extract proot binary
        File prootFile = new File(terminalDir, PROOT_BINARY);
        if (!prootFile.exists()) {
            try (InputStream in = am.open("terminal/" + PROOT_BINARY);
                 FileOutputStream out = new FileOutputStream(prootFile)) {
                copyStream(in, out);
            }
            prootFile.setExecutable(true, false);
            prootFile.setWritable(false);
            Log.i(TAG, "Extracted proot binary to " + prootFile.getAbsolutePath());
        }

        // Extract and unpack rootfs archive — prefer Ubuntu (preinstalled stack),
        // fall back to Alpine minirootfs when Ubuntu isn't bundled.
        File resolvedRootfs = resolveRootfsDir(terminalDir);
        String installedOs = detectRootfsOs(resolvedRootfs);
        if ("unknown".equals(installedOs)) installedOs = readInstalledOsMarker(terminalDir);
        if (rootfsHasCriticalBinaries(resolvedRootfs)) {
            if (!"unknown".equals(installedOs)) {
                writeInstalledOsMarker(terminalDir, "ubuntu".equals(installedOs) ? "Ubuntu" : "Alpine");
            }
            return;
        }

        String archiveName = null;
        String distroLabel = null;
        if ("ubuntu".equals(installedOs) && assetExists(am, "terminal/" + UBUNTU_ARCHIVE)) {
            archiveName = UBUNTU_ARCHIVE;
            distroLabel = "Ubuntu";
        } else if ("alpine".equals(installedOs) && assetExists(am, "terminal/" + ALPINE_ARCHIVE)) {
            archiveName = ALPINE_ARCHIVE;
            distroLabel = "Alpine";
        } else if ("unknown".equals(installedOs) && assetExists(am, "terminal/" + UBUNTU_ARCHIVE)) {
            archiveName = UBUNTU_ARCHIVE;
            distroLabel = "Ubuntu";
        } else if ("unknown".equals(installedOs) && assetExists(am, "terminal/" + ALPINE_ARCHIVE)) {
            archiveName = ALPINE_ARCHIVE;
            distroLabel = "Alpine";
        }
        if (archiveName == null) {
            throw new IOException("No rootfs archive found in assets (expected terminal/ubuntu-rootfs.tar.gz or terminal/alpine-minirootfs.tar.gz)");
        }

        String targetOs = "Ubuntu".equals(distroLabel) ? "ubuntu" : "alpine";
        File rootfsDir = rootfsDirForOs(terminalDir, targetOs);
        File stagingDir = new File(terminalDir, "rootfs-" + targetOs + ".repairing");
        if (stagingDir.exists()) deleteRecursive(stagingDir);
        stagingDir.mkdirs();
        File archive = new File(terminalDir, archiveName);
        try {
            try (InputStream in = am.open("terminal/" + archiveName);
                 FileOutputStream out = new FileOutputStream(archive)) {
                copyStream(in, out);
            }
            Log.i(TAG, "Extracted " + distroLabel + " archive to " + archive.getAbsolutePath());

            List<String[]> failedSymlinks = new ArrayList<>();
            untar(archive, stagingDir, failedSymlinks);
            materializeSymlinks(stagingDir, failedSymlinks);

            File busybox = new File(stagingDir, "bin/busybox");
            if (busybox.exists()) busybox.setExecutable(true, false);
            File homeDir = new File(stagingDir, "root");
            if (!homeDir.exists()) homeDir.mkdirs();
            File resolv = new File(stagingDir, "etc/resolv.conf");
            if (!resolv.exists()) {
                resolv.getParentFile().mkdirs();
                try (FileOutputStream out = new FileOutputStream(resolv)) {
                    out.write("nameserver 8.8.8.8\nnameserver 1.1.1.1\n".getBytes());
                }
            }

            if (rootfsHasCriticalBinaries(stagingDir)) {
                new File(stagingDir, ".gia-rootfs-ok").createNewFile();
                replaceRootfs(stagingDir, rootfsDir, terminalDir, targetOs);
                Log.i(TAG, "Unpacked " + distroLabel + " rootfs to " + rootfsDir.getAbsolutePath());
            } else {
                throw new IOException(distroLabel + " rootfs extraction incomplete — /bin/sh or /usr/bin/env missing");
            }
        } catch (IOException e) {
            if (stagingDir.exists()) deleteRecursive(stagingDir);
            throw e;
        } finally {
            archive.delete();
        }
    }

    /**
     * True when the rootfs actually contains the binaries proot needs to boot
     * the guest: /bin/busybox (the real binary) plus /bin/sh and /usr/bin/env
     * (busybox applet links that extraction must materialize), and libz.so.1
     * (needed by apk itself — a relative-target symlink, historically the
     * first casualty of any symlink-resolution bug since it's the only
     * shared-library symlink outside the busybox applet paths). Checking
     * libz.so.1 specifically catches a broken/empty materialization here
     * instead of letting it silently "succeed" and leaving apk permanently
     * unusable until the user manually clears app data.
     */
    static boolean rootfsHasCriticalBinaries(File rootfsDir) {
        File sh = new File(rootfsDir, "bin/sh");
        File env = new File(rootfsDir, "usr/bin/env");
        if (!sh.exists() || sh.length() == 0 || !env.exists() || env.length() == 0) return false;

        // Ubuntu/Debian rootfs has no busybox: its /bin/sh is dash and
        // /usr/bin/env is coreutils. Requiring busybox unconditionally made
        // every Ubuntu install look broken to startSession() (and, worse,
        // made extractAssets() delete and replace a valid Ubuntu rootfs with
        // the bundled Alpine one on the next app launch).
        if (isUbuntuRootfs(rootfsDir)) return true;

        File busybox = new File(rootfsDir, "bin/busybox");
        File libz = new File(rootfsDir, "usr/lib/libz.so.1");
        boolean libzOk = !libz.exists() || libz.length() > 0; // absent is fine, empty is not
        return busybox.exists() && busybox.length() > 0 && libzOk;
    }

    /**
     * Best-effort distro detection from the rootfs itself, so status checks and
     * package commands don't depend on a separate marker file being written
     * correctly (or surviving a failed download/marker write).
     */
    static String detectRootfsOs(File rootfsDir) {
        if (rootfsDir == null || !rootfsDir.isDirectory()) return "unknown";
        if (new File(rootfsDir, "etc/alpine-release").exists()) return "alpine";
        File osRelease = new File(rootfsDir, "etc/os-release");
        if (osRelease.exists()) {
            try {
                String text = new String(java.nio.file.Files.readAllBytes(osRelease.toPath()));
                String lower = text.toLowerCase(java.util.Locale.ROOT);
                if (lower.contains("id=ubuntu") || lower.contains("id=debian") || lower.contains("ubuntu")) {
                    return "ubuntu";
                }
                if (lower.contains("id=alpine") || lower.contains("alpine")) return "alpine";
            } catch (Exception ignored) { /* fall through */ }
        }
        if (new File(rootfsDir, "etc/debian_version").exists()) return "ubuntu";
        if (new File(rootfsDir, "bin/busybox").exists()) return "alpine";
        return "unknown";
    }

    static boolean isUbuntuRootfs(File rootfsDir) {
        return "ubuntu".equals(detectRootfsOs(rootfsDir));
    }

    static File rootfsDirForOs(File terminalDir, String os) {
        String normalized = "ubuntu".equalsIgnoreCase(os) ? "ubuntu" : "alpine";
        return new File(terminalDir, ROOTFS_DIR + "-" + normalized);
    }

    /**
     * Resolve the active distro and migrate the pre-multi-distro rootfs without
     * copying or deleting its contents. The marker selects the active install;
     * an unmarked legacy install is identified from its files.
     */
    static synchronized File resolveRootfsDir(File terminalDir) throws IOException {
        restoreRootfsBackup(terminalDir, "rootfs-alpine");
        restoreRootfsBackup(terminalDir, "rootfs-ubuntu");
        File legacyRootfs = new File(terminalDir, ROOTFS_DIR);
        String installedOs = readInstalledOsMarker(terminalDir);
        String legacyOs = detectRootfsOs(legacyRootfs);
        if ("unknown".equals(legacyOs) && !"unknown".equals(installedOs)) {
            legacyOs = installedOs;
        }

        if (legacyRootfs.exists() && !"unknown".equals(legacyOs)) {
            File migratedRootfs = rootfsDirForOs(terminalDir, legacyOs);
            if (!migratedRootfs.exists()) {
                if (!legacyRootfs.renameTo(migratedRootfs)) {
                    throw new IOException("Could not preserve the existing " + legacyOs + " rootfs during migration");
                }
                installedOs = legacyOs;
                writeInstalledOsMarker(terminalDir, legacyOs);
            }
        }

        if (!"unknown".equals(installedOs)) {
            File activeRootfs = rootfsDirForOs(terminalDir, installedOs);
            if (activeRootfs.isDirectory()) return activeRootfs;
        }

        File ubuntuRootfs = rootfsDirForOs(terminalDir, "ubuntu");
        if (rootfsHasCriticalBinaries(ubuntuRootfs)) return ubuntuRootfs;
        File alpineRootfs = rootfsDirForOs(terminalDir, "alpine");
        if (rootfsHasCriticalBinaries(alpineRootfs)) return alpineRootfs;
        return legacyRootfs;
    }

    private static void restoreRootfsBackup(File terminalDir, String rootfsName) throws IOException {
        File rootfs = new File(terminalDir, rootfsName);
        File backup = new File(terminalDir, rootfsName + ".previous");
        if (!rootfs.exists() && backup.exists() && !backup.renameTo(rootfs)) {
            throw new IOException("Could not restore the previous " + rootfsName + " after an interrupted update");
        }
    }

    /**
     * Swap a freshly extracted, verified rootfs into place without destroying
     * the install it replaces: the old tree is renamed aside first and put
     * back if activation fails.
     */
    static synchronized void replaceRootfs(File stagingDir, File rootfsDir, File terminalDir, String osId) throws IOException {
        File backup = new File(terminalDir, rootfsDir.getName() + ".previous");
        restoreRootfsBackup(terminalDir, rootfsDir.getName());
        if (backup.exists()) deleteRecursive(backup);
        boolean hadExisting = rootfsDir.exists();
        if (hadExisting && !rootfsDir.renameTo(backup)) {
            throw new IOException("Could not preserve the existing rootfs before replacing it");
        }
        if (!stagingDir.renameTo(rootfsDir)) {
            if (hadExisting && !backup.renameTo(rootfsDir)) {
                throw new IOException("Rootfs update failed and the previous rootfs could not be restored");
            }
            throw new IOException("Could not activate the verified rootfs");
        }
        try {
            writeInstalledOsMarker(terminalDir, osId);
        } catch (IOException e) {
            deleteRecursive(rootfsDir);
            if (hadExisting && !backup.renameTo(rootfsDir)) {
                throw new IOException("Distro activation failed and the previous rootfs could not be restored", e);
            }
            throw e;
        }
        if (backup.exists()) deleteRecursive(backup);
    }

    static File resolveRootfsDir(Context context) throws IOException {
        File terminalDir = new File(context.getFilesDir(), TERMINAL_DIR);
        return resolveRootfsDir(terminalDir);
    }

    static boolean hasInstalledDistro(File terminalDir, String os) {
        return rootfsHasCriticalBinaries(rootfsDirForOs(terminalDir, os))
            || ("unknown".equals(detectRootfsOs(rootfsDirForOs(terminalDir, os)))
                && os.equals(readInstalledOsMarker(terminalDir))
                && rootfsHasCriticalBinaries(new File(terminalDir, ROOTFS_DIR)));
    }

    static String readInstalledOsMarker(File terminalDir) {
        File marker = new File(terminalDir, "installed-os.txt");
        if (!marker.exists()) return "unknown";
        try {
            String value = new String(java.nio.file.Files.readAllBytes(marker.toPath())).trim().toLowerCase(java.util.Locale.ROOT);
            return "ubuntu".equals(value) || "alpine".equals(value) ? value : "unknown";
        } catch (IOException e) {
            Log.w(TAG, "Could not read installed distro marker", e);
            return "unknown";
        }
    }

    /** Persist the distro selected for subsequent terminal commands. */
    static void writeInstalledOsMarker(File terminalDir, String distroLabel) throws IOException {
        File marker = new File(terminalDir, "installed-os.txt");
        try (FileOutputStream out = new FileOutputStream(marker)) {
            out.write(("Ubuntu".equalsIgnoreCase(distroLabel) ? "ubuntu" : "alpine").getBytes());
        }
    }

    /**
     * Replace every symlink entry that failed to materialize with a real file:
     * copy the busybox binary for applet paths (bin/, sbin/, usr/bin/,
     * usr/sbin/), or mkdir for anything that looks like a directory link.
     */
    static void materializeSymlinks(File rootfsDir, List<String[]> failedSymlinks) throws IOException {
        if (failedSymlinks.isEmpty()) return;
        File busybox = new File(rootfsDir, "bin/busybox");
        String canonicalRoot = rootfsDir.getCanonicalPath();
        int fixed = 0;
        for (String[] entry : failedSymlinks) {
            File link = new File(rootfsDir, entry[0]);
            if (link.exists() && link.length() > 0) continue; // already materialized
            link.getParentFile().mkdirs();

            // Resolve the symlink target the way POSIX actually does it: an
            // absolute target is rooted at the rootfs root, but a *relative*
            // target — the common case for versioned shared libraries, e.g.
            // "usr/lib/libz.so.1 -> libz.so.1.3.1" — is relative to the
            // symlink's OWN directory, not the rootfs root. Resolving it
            // against the root (the previous behavior here) silently
            // produces a nonexistent path for every relative-target symlink
            // outside the rootfs top level, which fell through every branch
            // below into the empty-placeholder last resort — e.g. libz.so.1
            // became a 0-byte file, and every binary that dlopen()s it
            // (apk, in particular) failed with "Exec format error" followed
            // by cascading "symbol not found" errors for everything libz
            // provides.
            File targetFile = entry[1].startsWith("/")
                    ? new File(rootfsDir, entry[1].substring(1))
                    : new File(link.getParentFile(), entry[1]);

            // Guard against a target that resolves outside the rootfs (e.g.
            // a malicious "../../.." link) — the same protection extractTar()
            // already applies to regular file entries.
            try {
                String canonicalTarget = targetFile.getCanonicalPath();
                if (!canonicalTarget.equals(canonicalRoot) && !canonicalTarget.startsWith(canonicalRoot + File.separator)) {
                    Log.w(TAG, "materializeSymlinks: skipping symlink escaping rootfs: " + entry[0] + " -> " + entry[1]);
                    continue;
                }
            } catch (IOException ignored) {
                // Canonicalization failure just means the path doesn't exist yet;
                // let the existence checks below handle it normally.
            }

            if (targetFile.exists() && targetFile.isFile()) {
                // Target was extracted — copy its content
                copyFile(targetFile, link);
                link.setExecutable(targetFile.canExecute() || isAppletPath(entry[0]), false);
                fixed++;
            } else if (busybox.exists() && isAppletPath(entry[0])) {
                // Fallback for applet paths: copy busybox directly
                copyFile(busybox, link);
                link.setExecutable(true, false);
                fixed++;
            } else if (targetFile.exists() && targetFile.isDirectory()) {
                link.mkdirs();
                fixed++;
            } else {
                // Last resort: create empty placeholder so the path exists.
                // Loud on purpose — an empty .so or binary here is a silent
                // landmine (e.g. "Exec format error" far downstream in apk)
                // unless it's logged clearly at the point it's created.
                Log.e(TAG, "materializeSymlinks: could not resolve " + entry[0]
                        + " -> " + entry[1] + " (expected target at "
                        + targetFile.getPath() + ", not found) — writing empty placeholder");
                link.getParentFile().mkdirs();
                if (!link.exists()) {
                    try (FileOutputStream fos = new FileOutputStream(link)) {
                        // empty file — better than a missing path, but callers
                        // relying on its content will fail; see log above.
                    }
                }
            }
        }
        Log.i(TAG, "materializeSymlinks: fixed " + fixed + "/" + failedSymlinks.size() + " symlinks");
    }

    /**
     * Ensure critical binaries exist by copying busybox directly.
     * Called after materializeSymlinks as a safety net — if the symlink
     * resolution somehow missed /bin/sh or /usr/bin/env, this guarantees
     * they exist before verification.
     */
    static void ensureCriticalBinaries(File rootfsDir) {
        File busybox = new File(rootfsDir, "bin/busybox");
        if (!busybox.exists()) return;
        // /bin/sh
        File sh = new File(rootfsDir, "bin/sh");
        if (!sh.exists() || sh.length() == 0) {
            sh.getParentFile().mkdirs();
            try {
                copyFile(busybox, sh);
                sh.setExecutable(true, false);
                Log.i(TAG, "ensureCriticalBinaries: created /bin/sh from busybox");
            } catch (IOException e) {
                Log.e(TAG, "ensureCriticalBinaries: failed to create /bin/sh: " + e.getMessage());
            }
        }
        // /usr/bin/env
        File env = new File(rootfsDir, "usr/bin/env");
        if (!env.exists() || env.length() == 0) {
            env.getParentFile().mkdirs();
            try {
                copyFile(busybox, env);
                env.setExecutable(true, false);
                Log.i(TAG, "ensureCriticalBinaries: created /usr/bin/env from busybox");
            } catch (IOException e) {
                Log.e(TAG, "ensureCriticalBinaries: failed to create /usr/bin/env: " + e.getMessage());
            }
        }
    }

    private static boolean isAppletPath(String name) {
        // Tar entries are usually stored as "./bin/sh" — strip the leading
        // "./" before matching applet directories.
        String n = name != null && name.startsWith("./") ? name.substring(2) : name;
        return n.startsWith("bin/") || n.startsWith("sbin/")
                || n.startsWith("usr/bin/") || n.startsWith("usr/sbin/");
    }

    private static boolean assetExists(AssetManager am, String path) {
        try {
            am.open(path).close();
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    static void deleteRecursive(File f) {
        if (f == null || !f.exists()) return;
        File[] children = f.listFiles();
        if (children != null) {
            for (File c : children) deleteRecursive(c);
        }
        f.delete();
    }

    /**
     * Returns the app-private terminal directory.
     */
    public File getTerminalDir() {
        return new File(getFilesDir(), TERMINAL_DIR);
    }

    /**
     * Returns the rootfs directory.
     */
    public File getRootfsDir() {
        try {
            return resolveRootfsDir(getTerminalDir());
        } catch (IOException e) {
            Log.e(TAG, "Failed to resolve active rootfs", e);
            return new File(getTerminalDir(), ROOTFS_DIR);
        }
    }

    /**
     * Returns the proot binary path.
     */
    public String getProotPath() {
        return new File(getTerminalDir(), PROOT_BINARY).getAbsolutePath();
    }

    /**
     * Force-delete the rootfs and re-extract from assets.
     * 
     * This breaks the chicken-and-egg where a broken rootfs prevents
     * provisioning but provisioning needs a working terminal. Called from
     * GIATerminalPlugin.reinstallRootfs().
     *
     * @return true if re-extraction succeeded and rootfs has critical binaries
     */
    public static synchronized boolean forceReextractRootfs(Context context) {
        File stagingDir = null;
        try {
            File terminalDir = new File(context.getFilesDir(), TERMINAL_DIR);
            File rootfsDir = resolveRootfsDir(terminalDir);
            String installedOs = detectRootfsOs(rootfsDir);
            if ("unknown".equals(installedOs)) installedOs = readInstalledOsMarker(terminalDir);

            // Extract assets (same logic as extractAssets but for rootfs only)
            AssetManager am = context.getAssets();
            String archiveName = null;
            String distroLabel = null;
            if ("ubuntu".equals(installedOs)) {
                if (assetExists(am, "terminal/" + UBUNTU_ARCHIVE)) {
                    archiveName = UBUNTU_ARCHIVE;
                    distroLabel = "Ubuntu";
                }
            } else if ("alpine".equals(installedOs)) {
                if (assetExists(am, "terminal/" + ALPINE_ARCHIVE)) {
                    archiveName = ALPINE_ARCHIVE;
                    distroLabel = "Alpine";
                }
            } else if (assetExists(am, "terminal/" + UBUNTU_ARCHIVE)) {
                archiveName = UBUNTU_ARCHIVE;
                distroLabel = "Ubuntu";
                rootfsDir = rootfsDirForOs(terminalDir, "ubuntu");
            } else if (assetExists(am, "terminal/" + ALPINE_ARCHIVE)) {
                archiveName = ALPINE_ARCHIVE;
                distroLabel = "Alpine";
                rootfsDir = rootfsDirForOs(terminalDir, "alpine");
            }

            if (archiveName == null) {
                Log.e(TAG, "No rootfs archive found in assets");
                return false;
            }

            String osId = "Ubuntu".equals(distroLabel) ? "ubuntu" : "alpine";
            rootfsDir = rootfsDirForOs(terminalDir, osId);
            stagingDir = new File(terminalDir, "rootfs-" + osId + ".repairing");
            if (stagingDir.exists()) deleteRecursive(stagingDir);
            stagingDir.mkdirs();
            Log.i(TAG, "Re-extracting " + distroLabel + " into a staging directory");

            File archive = new File(terminalDir, archiveName);
            try (InputStream in = am.open("terminal/" + archiveName);
                 FileOutputStream out = new FileOutputStream(archive)) {
                copyStream(in, out);
            }

            List<String[]> failedSymlinks = new ArrayList<>();
            untar(archive, stagingDir, failedSymlinks);
            archive.delete();

            materializeSymlinks(stagingDir, failedSymlinks);

            // Harden
            File busybox = new File(stagingDir, "bin/busybox");
            if (busybox.exists()) busybox.setExecutable(true, false);
            File homeDir = new File(stagingDir, "root");
            if (!homeDir.exists()) homeDir.mkdirs();
            File resolv = new File(stagingDir, "etc/resolv.conf");
            if (!resolv.exists()) {
                resolv.getParentFile().mkdirs();
                try (FileOutputStream out = new FileOutputStream(resolv)) {
                    out.write("nameserver 8.8.8.8\nnameserver 1.1.1.1\n".getBytes());
                }
            }

            boolean ok = rootfsHasCriticalBinaries(stagingDir);
            if (ok) {
                new File(stagingDir, ".gia-rootfs-ok").createNewFile();
                replaceRootfs(stagingDir, rootfsDir, terminalDir, osId);
                Log.i(TAG, "Re-extraction succeeded — " + distroLabel + " rootfs ready");
            } else {
                Log.e(TAG, "Re-extraction incomplete — critical binaries missing");
                deleteRecursive(stagingDir);
                return false;
            }
            return true;
        } catch (Exception e) {
            if (stagingDir != null && stagingDir.exists()) deleteRecursive(stagingDir);
            Log.e(TAG, "forceReextractRootfs failed", e);
            return false;
        }
    }

    // -------------------------------------------------------------------------
    // Session management
    // -------------------------------------------------------------------------

    /**
     * Resolve the proot binary path, trying native library directory first
     * (avoids Android 10+ W^X policy on app-private directories), then falling
     * back to asset extraction.
     */
    static String resolveProotPath(Context context) {
        // Native library directory is always executable on all Android versions
        String nativeLibPath = context.getApplicationInfo().nativeLibraryDir
                + File.separator + "libproot.so";
        File nativeProot = new File(nativeLibPath);
        if (nativeProot.exists() && nativeProot.canRead()) {
            Log.i(TAG, "Using proot from native lib dir: " + nativeLibPath);
            return nativeLibPath;
        }

        // Fall back: extracted from assets to app-private files/terminal/
        return new File(new File(context.getFilesDir(), TERMINAL_DIR), PROOT_BINARY).getAbsolutePath();
    }

    /**
     * Resolve the path to proot's "loader" helper for a given ABI, or null if
     * it isn't present in the native library directory.
     *
     * <p>proot ships an *unbundled* loader: instead of proot extracting its
     * embedded loader to a temp file and exec'ing it (which fails outright on
     * Android 10+ — that temp file lives in app-private, non-executable
     * storage, producing "execve(...): Permission denied" on every guest
     * command), the loader ships as its own file so it can sit in
     * nativeLibraryDir next to proot itself — the one location the OS always
     * keeps executable, install-verified, regardless of targetSdkVersion.
     * Once proot and its loader both run from there, the loader manually maps
     * and runs every other guest binary without ever calling
     * execve()/mmap(PROT_EXEC) on a file inside the non-executable rootfs
     * directory again.
     *
     * <p>These binaries (and the whole invocation pattern in this class) are
     * copied from github.com/SimonSchubert/Kai — see
     * jniLibs/THIRD_PARTY_LICENSES.md for the exact source commit and license
     * terms (proot is GPL-2.0, its talloc dependency is LGPL-3.0).
     *
     * @param fileName "libproot-loader.so" (64-bit) or "libproot-loader32.so" (32-bit)
     */
    private static String resolveLoaderPath(Context context, String fileName) {
        String path = context.getApplicationInfo().nativeLibraryDir + File.separator + fileName;
        File f = new File(path);
        return (f.exists() && f.canRead()) ? path : null;
    }

    /**
     * Start a new terminal session running the given command inside proot+Alpine.
     *
     * @param sessionId Unique session identifier
     * @param command   Shell command(s) to execute
     * @return The TerminalSession, or throws if startup fails
     */
    public static TerminalSession startSession(Context context, String sessionId, String command)
            throws IOException {
        return startSession(context, sessionId, command, null, null);
    }

    /**
     * Start a new terminal session running the given command inside proot+Alpine.
     *
     * @param sessionId Unique session identifier
     * @param command   Shell command(s) to execute
     * @param workdir   Working directory inside the guest (null/empty = /root)
     * @param env       Extra environment variables for the guest (may be null)
     * @return The TerminalSession, or throws if startup fails
     */
    public static TerminalSession startSession(Context context, String sessionId, String command,
                                               String workdir, Map<String, String> env)
            throws IOException {

        GIATerminalService service = null;
        if (context instanceof GIATerminalService) {
            service = (GIATerminalService) context;
        }

        File rootfsDir = resolveRootfsDir(context);
        if (!rootfsHasCriticalBinaries(rootfsDir)) {
            throw new IOException("Terminal is not installed or its root filesystem is incomplete. Install it in Settings > Terminal before running commands.");
        }

        // The rootfs itself is valid already; this latch only covers the
        // foreground service extracting the bundled proot binary. Waiting here
        // is harmless, but a missing service must not turn every command into
        // a 60-second stall.
        try {
            if (!extractionLatch.await(60, TimeUnit.SECONDS)) {
                throw new IOException("Terminal rootfs extraction timed out — try again in a few seconds.");
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IOException("Interrupted while waiting for terminal rootfs extraction", e);
        }
        if (extractionFailed) {
            throw new IOException("Terminal rootfs failed to extract — check the terminal setup in Settings and tap Set Up Environment.");
        }


        String prootPath = resolveProotPath(context);
        String rootfsPath = rootfsDir.getAbsolutePath();

        // proot needs a writable scratch directory to build its "glue" rootfs.
        // Android apps have no /tmp, and without this proot fails immediately
        // with "can't create temporary directory" before it ever gets to the
        // guest rootfs — which is also what was producing the downstream
        // "can't chdir /root/." and "/usr/bin/env not found" errors, since
        // proot's own initialization never completed. Also bound into the
        // guest at /tmp itself, matching Kai's proven setup (see below).
        File prootTmpDir = new File(context.getCacheDir(), "proot-tmp");
        if (!prootTmpDir.exists()) {
            prootTmpDir.mkdirs();
        }

        // Build proot's argv directly instead of one big "sh -c '<string>'".
        // The previous approach ran proot as a child of an intermediate sh
        // process, with the *entire* proot invocation — flags, binds, and the
        // guest command — concatenated into one shell string that sh then had
        // to re-parse (word-splitting, quote handling, glob expansion, all of
        // it). That's an extra process and an extra layer of string escaping
        // for no benefit; proot itself is a perfectly good top-level process.
        // This, the binaries below, and the flag/env set are copied from
        // github.com/SimonSchubert/Kai (ProotLauncher.kt) — a real,
        // actively-maintained Android app doing the same thing (Alpine/Ubuntu
        // via proot, no root) in production. See jniLibs/THIRD_PARTY_LICENSES.md.
        List<String> prootArgs = buildProotArgs(prootPath, rootfsPath, prootTmpDir.getAbsolutePath(), command, workdir, env);

        // Setup I/O pipes — PipedOutputStream connects TO PipedInputStream
        PipedInputStream stdinIn = new PipedInputStream();
        PipedOutputStream stdinOut = new PipedOutputStream(stdinIn);
        // We'll capture stdout+stderr merged; use ProcessBuilder redirectErrorStream(true)
        ProcessBuilder pb = new ProcessBuilder();
        pb.command(prootArgs);
        pb.directory(new File(rootfsPath).getParentFile());
        pb.redirectErrorStream(true);
        configureProotEnvironment(pb, context, prootTmpDir, env);

        Process process;
        try {
            process = pb.start();
        } catch (IOException e) {
            String msg = e.getMessage();
            if (msg != null && (msg.contains("error=13") || msg.contains("Permission denied") || msg.contains("EACCES"))) {
                // If native lib path failed, that's unexpected (it should always be executable)
                boolean fromNativeLib = prootPath.contains("libproot.so");
                if (fromNativeLib) {
                    // Fall back to asset extraction
                    Log.w(TAG, "Native lib path blocked by W^X, falling back to asset extraction");
                    File terminalDir = new File(context.getFilesDir(), TERMINAL_DIR);
                    File terminalProot = new File(terminalDir, PROOT_BINARY);
                    String fallbackRootfs = rootfsPath;
                    if (!terminalProot.exists()) {
                        throw new IOException(
                            "Cannot execute proot from native lib dir (W^X) and asset extraction " +
                            "not yet complete. Try again in a few seconds.",
                            e
                        );
                    }
                    pb.command(buildProotArgs(terminalProot.getAbsolutePath(), fallbackRootfs, prootTmpDir.getAbsolutePath(), command, workdir, env));
                    try {
                        process = pb.start();
                        Log.i(TAG, "Asset extraction fallback succeeded");
                    } catch (IOException e2) {
                        // This fallback binary lives in app-private storage,
                        // same as the rootfs itself — it hits the identical
                        // W^X restriction and was never going to work on
                        // Android 10+. It only exists for the very unlikely
                        // case nativeLibraryDir/libproot.so is missing.
                        throw new IOException(
                            "Cannot execute proot from any location. Android blocks execution of " +
                            "binaries in the app's own writable storage on Android 10+. The native " +
                            "library copy (jniLibs/libproot.so) should handle this — if you're seeing " +
                            "this, that file is likely missing from this build.",
                            e2
                        );
                    }
                } else {
                    throw new IOException(
                        "Cannot execute proot: Android blocks execution of binaries in the app's " +
                        "own writable storage on Android 10+. jniLibs/libproot.so should avoid this " +
                        "— if you're seeing this, that file is likely missing from this build.",
                        e
                    );
                }
            } else {
                throw e;
            }
        }

        // Wire stdin to process
        OutputStream procStdin = process.getOutputStream();
        Thread stdinWriter = new Thread(() -> {
            try {
                byte[] buf = new byte[4096];
                int n;
                while ((n = stdinIn.read(buf)) != -1) {
                    procStdin.write(buf, 0, n);
                    procStdin.flush();
                }
            } catch (IOException ignored) {
            } finally {
                try { procStdin.close(); } catch (IOException ignored) {}
            }
        }, "term-stdin-" + sessionId.substring(0, 8));
        stdinWriter.setDaemon(true);
        stdinWriter.start();

        TerminalSession session = new TerminalSession(
                sessionId, command, process,
                stdinOut, stdinIn,
                process.getInputStream());

        sessions.put(sessionId, session);
        noteTerminalActivity();
        return session;
    }

    /**
     * Write data to a session's stdin.
     */
    public static void writeStdin(String sessionId, String data) throws IOException {
        TerminalSession session = sessions.get(sessionId);
        if (session == null) {
            throw new IOException("Session not found: " + sessionId);
        }
        session.stdinOut.write(data.getBytes());
        session.stdinOut.flush();
    }

    /**
     * Kill a terminal session.
     */
    public static void killSession(String sessionId) {
        TerminalSession session = sessions.remove(sessionId);
        if (session != null) {
            session.cleanup();
        }
        scheduleIdleStopIfIdle();
    }

    /**
     * List all active sessions.
     */
    public static List<Map<String, Object>> listSessions() {
        List<Map<String, Object>> result = new ArrayList<>();
        for (Map.Entry<String, TerminalSession> entry : sessions.entrySet()) {
            TerminalSession s = entry.getValue();
            Map<String, Object> info = new HashMap<>();
            info.put("sessionId", s.id);
            info.put("command", s.command);
            info.put("createdAt", s.createdAt);
            info.put("running", s.isRunning());
            result.add(info);
        }
        return result;
    }

    /**
     * Get the number of active sessions.
     */
    public static int getSessionCount() {
        return sessions.size();
    }

    /**
     * Get a session by ID.
     */
    public static TerminalSession getSession(String sessionId) {
        return sessions.get(sessionId);
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    /**
     * Build proot's argv directly (no intermediate shell) — matching the
     * proven invocation pattern from github.com/SimonSchubert/Kai
     * (ProotLauncher.kt). The final three elements run the guest command via
     * Alpine's /bin/sh -c "<command>"; the guest command is passed as one
     * discrete Java String, so it never needs manual shell-quote escaping.
     */
    static List<String> buildProotArgs(String prootPath, String rootfsPath, String tmpPath, String command) {
        return buildProotArgs(prootPath, rootfsPath, tmpPath, command, null, null);
    }

    static List<String> buildProotArgs(String prootPath, String rootfsPath, String tmpPath, String command,
                                       String workdir, Map<String, String> env) {
        List<String> args = new ArrayList<>();
        args.add(prootPath);
        args.add("--rootfs=" + rootfsPath);
        args.add("--bind=/dev");
        args.add("--bind=/proc");
        args.add("--bind=/sys");
        args.add("--bind=/dev/pts");
        args.add("--bind=/system");
        // /vendor and /apex hold core Android runtime pieces (since Android
        // 10, libc/libdl/libm and friends live under APEX modules, not plain
        // /system/lib64 anymore).
        args.add("--bind=/vendor");
        args.add("--bind=/apex");
        args.add("--bind=/data");
        args.add("--bind=/mnt");
        args.add("--bind=/storage");
        args.add("--bind=/proc/self/fd:/dev/fd");
        args.add("--bind=" + tmpPath + ":/tmp");
        // Fake root UID/GID (0/0). Without this, the guest shell shows
        // "root@..." in its own prompt string (that's just HOME=/root + a
        // hardcoded banner) but is NOT actually running as UID 0 inside the
        // sandbox — it's still the app's real unprivileged Android UID. apk's
        // package installs do real chown/chmod-to-root operations while
        // unpacking packages; those silently fail (or apk aborts) without
        // proot's fake-root UID mapping.
        args.add("-0");
        args.add("-w");
        // Mirror the remote sandbox server: honor the caller's workdir instead
        // of always starting in /root. Without this, TerminalService passes
        // workdir through but the native path silently ignores it — every
        // native exec ran in /root while the remote server ran the same
        // command in /workspace, splitting native vs remote tool behavior.
        args.add(workdir == null || workdir.isEmpty() ? "/root" : workdir);
        args.add("/bin/sh");
        args.add("-c");
        args.add(command);
        return args;
    }

    /**
     * Set every environment variable a spawned proot process needs, plus the
     * one process-wide prctl() call that must happen before spawning it.
     *
     * This used to be inlined separately in both GIATerminalService.startSession()
     * and GIATerminalPlugin's one-shot command path (buildPackageCmd/runProotCommand) —
     * two copies of the same setup that silently drifted apart. Every proot/loader
     * fix that went into this app over several releases (native-lib placement,
     * PROOT_LOADER, /apex+/vendor binds, PR_SET_DUMPABLE, the Kai binary swap) only
     * ever touched the startSession() copy, because that's the one used by the
     * interactive terminal UI — but the "Full Install" button, and every apk
     * install/search/update call, went through the OTHER, never-updated copy the
     * whole time. That's the actual reason none of those fixes appeared to work:
     * they were real fixes, applied to a code path Full Install doesn't use.
     * One shared method now; there is nowhere left for the two to diverge.
     */
    static void configureProotEnvironment(ProcessBuilder pb, Context context, File prootTmpDir) {
        configureProotEnvironment(pb, context, prootTmpDir, null);
    }

    static void configureProotEnvironment(ProcessBuilder pb, Context context, File prootTmpDir, Map<String, String> extraEnv) {
        // Caller-supplied env first so the guest's critical vars below
        // always WIN — a tool pass-through never gets to clobber HOME,
        // PATH, or the proot loader variables that make the sandbox work.
        if (extraEnv != null) {
            for (String key : extraEnv.keySet()) {
                if (key != null && extraEnv.get(key) != null) {
                    pb.environment().put(key, extraEnv.get(key));
                }
            }
        }
        pb.environment().put("HOME", "/root");
        pb.environment().put("PATH", "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin");
        pb.environment().put("TERM", "xterm-256color");
        pb.environment().put("LANG", "C.UTF-8");
        pb.environment().put("SHELL", "/bin/sh");
        // apk/wget/curl need this to validate HTTPS certs (e.g. fetching
        // packages from dl-cdn.alpinelinux.org) — was set in the old
        // one-shot command path (buildPackageCmd) but not here; carried
        // over during the consolidation of the two paths into this method.
        pb.environment().put("SSL_CERT_FILE", "/etc/ssl/certs/ca-certificates.crt");
        // proot itself is dynamically linked against libtalloc.so, which — like
        // proot — lives in nativeLibraryDir, not a system library path the
        // dynamic linker searches by default.
        pb.environment().put("LD_LIBRARY_PATH", context.getApplicationInfo().nativeLibraryDir);
        pb.environment().put("PROOT_TMP_DIR", prootTmpDir.getAbsolutePath());
        pb.environment().put("TMPDIR", prootTmpDir.getAbsolutePath());
        // Tell proot where its unbundled loader lives (see resolveLoaderPath()
        // doc comment). Only set these when the loader files are actually
        // present in nativeLibraryDir — if this build somehow shipped without
        // them, leave proot to its own (broken on Android 10+) embedded-loader
        // default rather than pointing it at a path that doesn't exist.
        String loader64 = resolveLoaderPath(context, "libproot-loader.so");
        String loader32 = resolveLoaderPath(context, "libproot-loader32.so");
        if (loader64 != null) pb.environment().put("PROOT_LOADER", loader64);
        if (loader32 != null) pb.environment().put("PROOT_LOADER_32", loader32);

        // The real fix for "ptrace(PEEKDATA): I/O error" cascading into
        // "execve(...): No such file or directory" / "chdir: Function not
        // implemented" on every guest command: Android sets a process's
        // "dumpable" attribute to 0 for every zygote-spawned app process
        // UNLESS it's a debug build (android:debuggable="true") or the
        // process explicitly opts back in via prctl(PR_SET_DUMPABLE, 1).
        // ptrace(PTRACE_PEEKDATA/POKEDATA) — which is exactly how proot
        // reads/writes a traced process's memory to translate its syscalls —
        // fails outright against a non-dumpable process. dumpable is
        // inherited across fork()/execve() (a plain, non-setuid exec like
        // ours doesn't reset it), so setting it to 1 here, on our own
        // process, before we spawn anything, propagates to the shell,
        // proot, and everything proot itself forks. This is unrelated to
        // which proot binary is in use — no proot build can work around its
        // own tracer being denied ptrace access to begin with.
        // android.system.Os.prctl() is a real public Android API (since API
        // 21) — no native/NDK code needed.
        try {
            final int PR_SET_DUMPABLE = 4;
            Os.prctl(PR_SET_DUMPABLE, 1, 0, 0, 0);
            Log.i(TAG, "Set PR_SET_DUMPABLE=1 so proot can ptrace its children");
        } catch (ErrnoException e) {
            Log.w(TAG, "prctl(PR_SET_DUMPABLE, 1) failed: " + e.getMessage());
        }
    }

    private static void copyStream(InputStream in, OutputStream out) throws IOException {
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) != -1) {
            out.write(buf, 0, n);
        }
        out.flush();
    }

    static void untar(File archive, File destDir, List<String[]> failedSymlinks) throws IOException {
        // We handle .tar.gz: decompress gzip then untar
        try (InputStream fis = new FileInputStream(archive);
             InputStream gzIn = new GZIPInputStream(fis)) {
            extractTar(gzIn, destDir, failedSymlinks);
        }
    }

    /**
     * Read exactly {@code len} bytes from {@code in} into {@code buf}.
     * Unlike {@link InputStream#read(byte[])}, this never returns fewer
     * bytes than requested unless EOF is hit. Returns true if all bytes
     * were read, false on premature EOF.
     */
    private static boolean readFully(InputStream in, byte[] buf, int len) throws IOException {
        int off = 0;
        while (off < len) {
            int n = in.read(buf, off, len - off);
            if (n == -1) return false;
            off += n;
        }
        return true;
    }

    private static void extractTar(InputStream in, File destDir, List<String[]> failedSymlinks) throws IOException {
        // Read tar format entries
        byte[] buf = new byte[8192];
        // Tar format: each entry is 512-byte header + data blocks
        byte[] header = new byte[512];
        String pendingLongName = null;
        int entryCount = 0;
        while (true) {
            if (!readFully(in, header, 512)) break; // EOF between entries — archive done
            if (header[0] == 0) break; // end of archive (null block)
            entryCount++;

            // Parse file name (first 100 bytes, null-terminated)
            int nameEnd = 0;
            while (nameEnd < 100 && header[nameEnd] != 0) nameEnd++;
            if (nameEnd == 0) break;
            String name = new String(header, 0, nameEnd, "UTF-8");

            // Parse size (bytes 124-135 as octal)
            long size = 0;
            for (int i = 124; i < 136 && i < header.length && header[i] != 0 && header[i] != ' '; i++) {
                size = size * 8 + (header[i] - '0');
            }

            // Determine file type (byte 156)
            int fileType = header[156] & 0xff;

            // GNU long name entry (././@LongLink): read the real name from payload
            if (name.equals("././@LongLink") && (fileType == 'L' || fileType == 'K')) {
                byte[] nameBuf = new byte[(int) Math.min(size, 4096)]; // cap to avoid OOM on corrupt headers
                if (!readFully(in, nameBuf, (int) Math.min(size, nameBuf.length))) {
                    Log.w(TAG, "Premature EOF reading @LongLink payload"); break;
                }
                skipPadding(in, size);
                pendingLongName = new String(nameBuf, 0, (int) Math.min(size, nameBuf.length), "UTF-8").trim();
                continue;
            }

            // PAX extended header (x/g): parse key=value pairs, skip the payload
            if (fileType == 'x' || fileType == 'g') {
                byte[] paxBuf = new byte[(int) Math.min(size, 65536)]; // cap to avoid OOM
                if (!readFully(in, paxBuf, (int) Math.min(size, paxBuf.length))) {
                    Log.w(TAG, "Premature EOF reading PAX header"); break;
                }
                String pax = new String(paxBuf, 0, (int) Math.min(size, paxBuf.length), "UTF-8");
                java.util.regex.Matcher m = java.util.regex.Pattern.compile("path=(.*)").matcher(pax);
                if (m.find()) {
                    String paxPath = m.group(1).replaceAll("\\s+$", "").trim();
                    if (!paxPath.isEmpty()) pendingLongName = paxPath;
                }
                skipPadding(in, size);
                continue;
            }

            if (pendingLongName != null) {
                name = pendingLongName;
                pendingLongName = null;
            }

            String cleanName = name.startsWith("./") ? name.substring(2) : name;
            File entryFile = new File(destDir, cleanName);

            // Security: prevent tar path traversal
            String canonicalDest = destDir.getCanonicalPath();
            String canonicalEntry = entryFile.getCanonicalPath();
            if (!canonicalEntry.startsWith(canonicalDest + File.separator)
                    && !canonicalEntry.equals(canonicalDest)) {
                throw new IOException("Tar entry escapes destination: " + name);
            }

            if (fileType == '5') {
                // Directory
                entryFile.mkdirs();
            } else if (fileType == '2') {
                // Symlink — ALWAYS defer to post-extraction pass.
                // Symlink targets (e.g. /bin/busybox) often appear LATER in
                // the tar stream than the symlinks that reference them.
                // Resolving during extraction fails because the target file
                // hasn't been written yet. We collect ALL symlinks here and
                // resolve them in one pass after every regular file is
                // extracted, guaranteeing targets exist.
                int linkEnd = 0;
                while (linkEnd < 100 && header[157 + linkEnd] != 0) linkEnd++;
                if (linkEnd > 0) {
                    String linkTarget = new String(header, 157, linkEnd, "UTF-8");
                    failedSymlinks.add(new String[]{ cleanName, linkTarget });
                }
            } else {
                // Alpine busybox applets are often symlinks with size 0 but
                // occasionally tar headers report typeflag '0' instead of '2'.
                if (size == 0 && isAppletPath(cleanName)) {
                    int linkEnd = 0;
                    while (linkEnd < 100 && header[157 + linkEnd] != 0) linkEnd++;
                    if (linkEnd > 0) {
                        String linkTarget = new String(header, 157, linkEnd, "UTF-8");
                        failedSymlinks.add(new String[]{ cleanName, linkTarget });
                        skipPadding(in, size);
                        continue;
                    }
                }
                // Regular file (or device/special — written as empty file)
                entryFile.getParentFile().mkdirs();
                try (FileOutputStream fout = new FileOutputStream(entryFile)) {
                    long remaining = size;
                    while (remaining > 0) {
                        int toRead = (int) Math.min(buf.length, remaining);
                        int n = in.read(buf, 0, toRead);
                        if (n == -1) break;
                        fout.write(buf, 0, n);
                        remaining -= n;
                    }
                }
                entryFile.setLastModified(
                        parseTarTimestamp(header, 136) * 1000L);
                // Tar stores the mode as octal in bytes 100-107. Without it,
                // executables (busybox!) come out non-executable and proot
                // reports "Permission denied" on every command.
                long mode = parseOctal(header, 100);
                if (mode > 0) {
                    entryFile.setExecutable((mode & 0111) != 0, false);
                    entryFile.setWritable((mode & 0222) != 0, false);
                    entryFile.setReadable((mode & 0444) != 0, false);
                }
            }

            // Skip padding to next 512-byte boundary
            skipPadding(in, size);
        }
        Log.i(TAG, "extractTar: processed " + entryCount + " entries into " + destDir.getAbsolutePath());
    }

    private static long parseOctal(byte[] header, int offset) {
        long value = 0;
        for (int i = offset; i < offset + 8 && i < header.length && header[i] != 0 && header[i] != ' '; i++) {
            char c = (char) header[i];
            if (c < '0' || c > '7') break;
            value = value * 8 + (c - '0');
        }
        return value;
    }

    static void copyFile(File src, File dst) throws IOException {
        try (InputStream in = new FileInputStream(src);
             OutputStream out = new FileOutputStream(dst)) {
            copyStream(in, out);
        }
    }

    /**
     * Skip padding bytes to align to the next 512-byte boundary.
     * Uses read() instead of skip() because Android's GZIPInputStream
     * can return 0 from skip(), causing an infinite loop.
     */
    private static void skipPadding(InputStream in, long size) throws IOException {
        long padding = (512 - (size % 512)) % 512;
        byte[] skipBuf = new byte[512];
        long remaining = padding;
        while (remaining > 0) {
            int toRead = (int) Math.min(skipBuf.length, remaining);
            int n = in.read(skipBuf, 0, toRead);
            if (n == -1) break;
            remaining -= n;
        }
    }

    private static long parseTarTimestamp(byte[] header, int offset) {
        long ts = 0;
        for (int i = offset; i < offset + 12 && i < header.length && header[i] != 0 && header[i] != ' '; i++) {
            ts = ts * 8 + (header[i] - '0');
        }
        return ts;
    }

    // -------------------------------------------------------------------------
    // Notification
    // -------------------------------------------------------------------------
    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Terminal Service",
                    NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Terminal active");
            channel.setShowBadge(false);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) {
                nm.createNotificationChannel(channel);
            }
        }
    }

    private Notification buildNotification(int sessionCount) {
        String text;
        if (sessionCount > 0) {
            text = sessionCount + " session" + (sessionCount != 1 ? "s" : "") + " active";
        } else {
            text = "Terminal active";
        }

        // Create a PendingIntent that opens the main activity (placeholder)
        Intent notificationIntent = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent pendingIntent = PendingIntent.getActivity(
                this, 0, notificationIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        return new NotificationCompat.Builder(this, CHANNEL_ID)
                .setContentTitle("GIA Terminal")
                .setContentText(text)
                .setSmallIcon(android.R.drawable.ic_menu_manage)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setOngoing(true)
                .setContentIntent(pendingIntent)
                .build();
    }

    /**
     * Get filesystem info for the terminal directory.
     */
    public static Map<String, Object> getFSInfo(Context context) {
        Map<String, Object> info = new HashMap<>();
        try {
            GIATerminalService service = null;
            if (context instanceof GIATerminalService) {
                service = (GIATerminalService) context;
            }
            File terminalDir;
            if (service != null) {
                terminalDir = service.getTerminalDir();
            } else {
                terminalDir = new File(context.getFilesDir(), TERMINAL_DIR);
            }

            if (terminalDir.exists()) {
                java.io.File filesDir = context.getFilesDir();
                long totalBytes = filesDir.getTotalSpace();
                long freeBytes = filesDir.getFreeSpace();
                long usedBytes = totalBytes - freeBytes;
                info.put("totalBytes", totalBytes);
                info.put("freeBytes", freeBytes);
                info.put("usedBytes", usedBytes);
            } else {
                info.put("totalBytes", 0L);
                info.put("freeBytes", 0L);
                info.put("usedBytes", 0L);
            }
        } catch (Exception e) {
            Log.e(TAG, "Error getting FS info", e);
            info.put("totalBytes", 0L);
            info.put("freeBytes", 0L);
            info.put("usedBytes", 0L);
        }
        return info;
    }
}
