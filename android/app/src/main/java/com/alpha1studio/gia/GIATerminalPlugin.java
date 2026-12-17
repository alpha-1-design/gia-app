package com.alpha1studio.gia;

import android.content.Context;
import android.content.Intent;
import android.util.Log;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * GIATerminalPlugin - Capacitor bridge to GIATerminalService.
 *
 * Provides exec, kill, listSessions, getFSInfo, and getStatus methods
 * that manage proot+Alpine terminal sessions running in a foreground service.
 */
@CapacitorPlugin(name = "GIATerminal")
public class GIATerminalPlugin extends Plugin {

    private static final String TAG = "GIATerminalPlugin";

    @Override
    public void load() {
        super.load();
        Log.i(TAG, "GIATerminalPlugin loaded");
        startTerminalService();
    }

    /**
     * Start the foreground terminal service.
     *
     * Deliberately swallows any exception here. This runs inside load(),
     * which Capacitor calls while registering the plugin with the bridge —
     * an uncaught exception at this point can knock the plugin registration
     * itself out, which is what makes JS see "GIATerminal plugin is not
     * implemented on android" instead of a real error from exec(). Service
     * start failures now surface as a normal call rejection the next time
     * exec() is used, instead of poisoning plugin availability app-wide.
     */
    private void startTerminalService() {
        try {
            Context context = getContext();
            File rootfsDir = GIATerminalService.resolveRootfsDir(context);
            if (!GIATerminalService.rootfsHasCriticalBinaries(rootfsDir)) {
                Log.i(TAG, "Skipping terminal service startup: rootfs is not installed");
                return;
            }
            Intent serviceIntent = new Intent(context, GIATerminalService.class);
            context.startForegroundService(serviceIntent);
        } catch (Exception e) {
            Log.e(TAG, "Failed to start GIATerminalService: " + e.getMessage(), e);
        }
    }

    /**
     * Execute a command inside a proot+Alpine terminal session.
     *
     * @param call Expects: command (string, required), workdir (string, optional),
     *             env (JSObject, optional), timeout (number, optional),
     *             sessionId (string, optional — auto-generated if omitted)
     */
    @PluginMethod
    public void exec(PluginCall call) {
        String command = call.getString("command");
        if (command == null || command.isEmpty()) {
            call.reject("command is required");
            return;
        }

        String sessionId = call.getString("sessionId");
        if (sessionId == null || sessionId.isEmpty()) {
            sessionId = UUID.randomUUID().toString();
        }
        int timeout = call.getInt("timeout", 30000); // default 30s

        try {
            // A fresh install happens while the plugin is already loaded; the
            // load-time service start was skipped because no rootfs existed
            // then. Start it now so startSession()'s extraction latch can
            // release and the foreground service owns the session.
            startTerminalService();
            // Start the session
            GIATerminalService.TerminalSession session =
                    GIATerminalService.startSession(getContext(), sessionId, command, workdirFrom(call), envFrom(call));

            // Wait for output with timeout
            String output = session.awaitOutput(timeout);

            // Give the OS a short grace window to reap the child before reading
            // its exit code. Previously we called process.exitValue() directly
            // after stream EOF, which races the JVM's reaper thread and throws
            // IllegalThreadStateException("process hasn't exited") — surfacing
            // as "Unexpected error: process hasn't exited" on every command.
            boolean exited = session.awaitExit(2000);
            int exitCode = session.exitCode();
            if (!exited) {
                output += "\n[command still running after " + timeout + "ms — session terminated]";
            }

            // Clean up the session
            GIATerminalService.killSession(sessionId);

            JSObject result = new JSObject();
            result.put("output", output);
            result.put("exitCode", exitCode);
            result.put("sessionId", sessionId);
            call.resolve(result);

        } catch (IOException e) {
            Log.e(TAG, "Failed to start session", e);
            call.reject("Failed to start terminal session: " + e.getMessage(), e);
        } catch (InterruptedException e) {
            Log.e(TAG, "Session interrupted", e);
            GIATerminalService.killSession(sessionId);
            call.reject("Terminal session interrupted", e);
        } catch (Exception e) {
            Log.e(TAG, "Unexpected error in exec", e);
            GIATerminalService.killSession(sessionId);
            call.reject("Unexpected error: " + e.getMessage(), e);
        }
    }

    /**
     * Optional working directory for the guest session, or null when unset.
     */
    private static String workdirFrom(PluginCall call) {
        String workdir = call.getString("workdir");
        return (workdir == null || workdir.isEmpty()) ? null : workdir;
    }

    /**
     * Optional extra environment variables for the guest session, or null when
     * none were supplied. Returns a plain Map so GIATerminalService does not
     * depend on Capacitor's JSObject on its own.
     */
    private static Map<String, String> envFrom(PluginCall call) {
        JSObject env = call.getObject("env");
        if (env == null || env.length() == 0) return null;
        Map<String, String> map = new HashMap<>();
        java.util.Iterator<String> keys = env.keys();
        while (keys.hasNext()) {
            String key = keys.next();
            Object value = env.opt(key);
            if (value != null) map.put(key, String.valueOf(value));
        }
        return map.isEmpty() ? null : map;
    }

    /**
     * Start a command in the background and return immediately (run-detached).
     *
     * Unlike exec(), the session is NOT awaited and NOT killed when this call
     * returns — it stays alive in the service's session map so long-running
     * processes (dev servers, watchers, downloads) survive between calls. Poll
     * its output with readOutput() and stop it with kill().
     *
     * @param call Expects: command (string, required), workdir (string, optional)
     */
    @PluginMethod
    public void spawn(PluginCall call) {
        String command = call.getString("command");
        if (command == null || command.isEmpty()) {
            call.reject("command is required");
            return;
        }

        String sessionId = UUID.randomUUID().toString();
        try {
            startTerminalService();
            GIATerminalService.TerminalSession session =
                    GIATerminalService.startSession(getContext(), sessionId, command, workdirFrom(call), envFrom(call));

            JSObject result = new JSObject();
            result.put("sessionId", sessionId);
            result.put("command", command);
            result.put("running", session.isRunning());
            call.resolve(result);
        } catch (IOException e) {
            Log.e(TAG, "Failed to spawn background session", e);
            GIATerminalService.killSession(sessionId);
            call.reject("Failed to start background session: " + e.getMessage(), e);
        } catch (Exception e) {
            Log.e(TAG, "Unexpected error in spawn", e);
            GIATerminalService.killSession(sessionId);
            call.reject("Unexpected error: " + e.getMessage(), e);
        }
    }

    /**
     * Read (and drain) the output produced so far by a background session.
     *
     * Non-blocking — returns whatever the session has buffered since the last
     * read. When the underlying process has exited, the session is removed
     * from the map so it can't leak; subsequent reads report gone=true.
     *
     * @param call Expects: sessionId (string, required)
     */
    @PluginMethod
    public void readOutput(PluginCall call) {
        String sessionId = call.getString("sessionId");
        if (sessionId == null || sessionId.isEmpty()) {
            call.reject("sessionId is required");
            return;
        }

        GIATerminalService.TerminalSession session = GIATerminalService.getSession(sessionId);
        if (session == null) {
            JSObject result = new JSObject();
            result.put("output", "");
            result.put("running", false);
            result.put("gone", true);
            result.put("exitCode", -1);
            call.resolve(result);
            return;
        }

        boolean running = session.isRunning();
        String output = session.drainOutput();
        int exitCode = session.exitCode();
        if (!running) {
            // Process finished — reap it from the map so the session doesn't leak.
            GIATerminalService.killSession(sessionId);
        }

        JSObject result = new JSObject();
        result.put("output", output);
        result.put("running", running);
        result.put("gone", false);
        result.put("exitCode", exitCode);
        call.resolve(result);
    }

    /**
     * Kill a terminal session by sessionId.
     *
     * @param call Expects: sessionId (string, required)
     */
    @PluginMethod
    public void kill(PluginCall call) {
        String sessionId = call.getString("sessionId");
        if (sessionId == null || sessionId.isEmpty()) {
            call.reject("sessionId is required");
            return;
        }

        try {
            GIATerminalService.killSession(sessionId);
            JSObject result = new JSObject();
            result.put("killed", true);
            result.put("sessionId", sessionId);
            call.resolve(result);
        } catch (Exception e) {
            Log.e(TAG, "Failed to kill session " + sessionId, e);
            call.reject("Failed to kill session: " + e.getMessage(), e);
        }
    }

    /**
     * List all active terminal sessions.
     */
    @PluginMethod
    public void listSessions(PluginCall call) {
        try {
            List<Map<String, Object>> sessions = GIATerminalService.listSessions();
            JSArray jsSessions = new JSArray();

            for (Map<String, Object> s : sessions) {
                JSObject obj = new JSObject();
                obj.put("sessionId", (String) s.get("sessionId"));
                obj.put("command", (String) s.get("command"));
                obj.put("createdAt", (Long) s.get("createdAt"));
                obj.put("running", (Boolean) s.get("running"));
                jsSessions.put(obj);
            }

            JSObject result = new JSObject();
            result.put("sessions", jsSessions);
            call.resolve(result);
        } catch (Exception e) {
            Log.e(TAG, "Failed to list sessions", e);
            call.reject("Failed to list sessions: " + e.getMessage(), e);
        }
    }

    /**
     * Get filesystem info for the terminal directory.
     */
    @PluginMethod
    public void getFSInfo(PluginCall call) {
        try {
            Map<String, Object> fsInfo = GIATerminalService.getFSInfo(getContext());

            JSObject result = new JSObject();
            result.put("totalBytes", (Long) fsInfo.get("totalBytes"));
            result.put("freeBytes", (Long) fsInfo.get("freeBytes"));
            result.put("usedBytes", (Long) fsInfo.get("usedBytes"));
            call.resolve(result);
        } catch (Exception e) {
            Log.e(TAG, "Failed to get FS info", e);
            call.reject("Failed to get filesystem info: " + e.getMessage(), e);
        }
    }

    /**
     * Get terminal service status: running state and session count.
     */
    @PluginMethod
    public void getStatus(PluginCall call) {
        try {
            int sessionCount = GIATerminalService.getSessionCount();

            JSObject result = new JSObject();
            result.put("running", true);
            result.put("sessionCount", sessionCount);
            call.resolve(result);
        } catch (Exception e) {
            Log.e(TAG, "Failed to get status", e);
            call.reject("Failed to get status: " + e.getMessage(), e);
        }
    }

    /**
     * Force-delete the rootfs and re-extract from assets on a background thread.
     * 
     * This breaks the chicken-and-egg where a broken rootfs prevents
     * provisioning (which needs a working terminal) but a working terminal
     * needs a good rootfs.
     */
    @PluginMethod
    public void reinstallRootfs(PluginCall call) {
        new Thread(() -> {
            try {
                boolean ok = GIATerminalService.forceReextractRootfs(getContext());
                if (ok) {
                    startTerminalService();
                    JSObject result = new JSObject();
                    result.put("success", true);
                    result.put("message", "Rootfs re-extracted successfully");
                    call.resolve(result);
                } else {
                    call.reject("Rootfs re-extraction completed but critical binaries are missing");
                }
            } catch (Exception e) {
                Log.e(TAG, "Failed to reinstall rootfs", e);
                call.reject("Failed to reinstall rootfs: " + e.getMessage(), e);
            }
        }, "rootfs-reinstall").start();
    }

    // -----------------------------------------------------------------------
    // Generic command execution (for workspace setup, etc.)
    // -----------------------------------------------------------------------

    private String currentRootfsPath() {
        try {
            return GIATerminalService.resolveRootfsDir(getContext()).getAbsolutePath();
        } catch (IOException e) {
            Log.e(TAG, "Failed to resolve active rootfs", e);
            return new File(new File(getContext().getFilesDir(), "terminal"), "rootfs").getAbsolutePath();
        }
    }

    @PluginMethod
    public void execCommand(PluginCall call) {
        String command = call.getString("command");
        if (command == null || command.isEmpty()) {
            call.reject("command is required");
            return;
        }
        int timeout = call.getInt("timeout", 30000);
        runProotCommand(call, currentRootfsPath(), command, timeout);
    }

    // -----------------------------------------------------------------------
    // On-device rootfs download with progress (Kai 9000 style)
    // -----------------------------------------------------------------------

    /** CDN mirror list — primary + fallbacks for mobile networks that block certain domains */
    private static final String[] ALPINE_MIRRORS = {
        "https://dl-cdn.alpinelinux.org/alpine/v3.21/releases",
        "https://dl-3.alpinelinux.org/alpine/v3.21/releases",
        "https://dl-4.alpinelinux.org/alpine/v3.21/releases",
    };
    private static final String[] UBUNTU_MIRRORS = {
        "https://cdimage.ubuntu.com/ubuntu-base/releases/24.04/release",
        "https://us.archive.ubuntu.com/ubuntu-base/releases/24.04/release",
        "https://releases.ubuntu.com/24.04/",
    };
    private static final int MAX_RETRIES = 3;
    private static final int RETRY_DELAY_MS = 2000;
    private final AtomicBoolean downloadInProgress = new AtomicBoolean(false);

    /**
     * Download Alpine rootfs from CDN with real-time progress events.
     * Emits 'rootfsProgress' events: { phase, progress, message, bytesDownloaded, totalBytes }
     * Phases: 'downloading', 'extracting', 'materializing', 'verifying', 'ready', 'error'
     */
    @PluginMethod
    public void downloadRootfs(PluginCall call) {
        if (downloadInProgress.getAndSet(true)) {
            call.reject("Download already in progress");
            return;
        }

        String arch = call.getString("arch", "aarch64");
        int archId = call.getInt("archId", 0);
        String os = call.getString("os", "alpine");
        boolean forceReinstall = call.getBoolean("forceReinstall", false);

        new Thread(() -> {
            try {
                doDownloadRootfs(arch, archId, os, forceReinstall);
                startTerminalService();
                downloadInProgress.set(false);
                JSObject result = new JSObject();
                result.put("success", true);
                result.put("message", "Terminal installed successfully");
                call.resolve(result);
            } catch (Exception e) {
                downloadInProgress.set(false);
                Log.e(TAG, "Rootfs download failed: " + e.getMessage(), e);
                emitProgress("error", 0, "Error: " + e.getMessage());
                call.reject("Download failed: " + e.getMessage(), e);
            }
        }, "rootfs-download").start();
    }

    private String userAgent() {
        try {
            String name = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0).versionName;
            return "GIA/" + (name != null ? name : "unknown");
        } catch (Exception e) {
            return "GIA";
        }
    }

    private void doDownloadRootfs(String arch, int archId, String os, boolean forceReinstall) throws IOException {
        Context ctx = getContext();
        File terminalDir = new File(ctx.getFilesDir(), "terminal");
        boolean isUbuntu = "ubuntu".equalsIgnoreCase(os);
        String osId = isUbuntu ? "ubuntu" : "alpine";
        GIATerminalService.resolveRootfsDir(terminalDir);
        File rootfsDir = GIATerminalService.rootfsDirForOs(terminalDir, osId);
        File stagingDir = new File(terminalDir, "rootfs-" + osId + ".installing");

        if (!forceReinstall && GIATerminalService.rootfsHasCriticalBinaries(rootfsDir)) {
            GIATerminalService.writeInstalledOsMarker(terminalDir, osId);
            emitProgress("ready", 100, (isUbuntu ? "Ubuntu" : "Alpine") + " already installed — switched active distro");
            return;
        }

        File archiveFile = new File(terminalDir, isUbuntu ? "ubuntu-base.tar.gz" : "alpine-minirootfs.tar.gz");

        terminalDir.mkdirs();
        stagingDir.mkdirs();

        String[] mirrors = isUbuntu ? UBUNTU_MIRRORS : ALPINE_MIRRORS;
        // Ubuntu uses arm64/amd64, not aarch64/x86_64, and lives flat in the release dir (no arch subdir)
        String ubuntuArch = "aarch64".equals(arch) ? "arm64" : "x86_64".equals(arch) ? "amd64" : arch;
        String filename = isUbuntu
            ? "ubuntu-base-24.04.5-base-" + ubuntuArch + ".tar.gz"
            : "alpine-minirootfs-3.21.0-" + arch + ".tar.gz";
        Exception lastError = null;

        // Previously: download success only meant "the socket didn't throw" —
        // a truncated response (mobile network drop mid-transfer, a mirror
        // serving a short/corrupt file) still set downloaded=true, and
        // extraction+verification ran exactly once against whatever came
        // through, with no path back to try another mirror. That silently
        // produced a rootfs missing bin/busybox itself (not just its applet
        // symlinks), which is the "missing: busybox /bin/sh /usr/bin/env"
        // failure. Now each mirror gets a full download+extract+verify
        // attempt, and a bad result on one mirror moves to the next.
        for (String mirror : mirrors) {
            String downloadUrl = isUbuntu ? mirror + "/" + filename : mirror + "/" + arch + "/" + filename;
            emitProgress("downloading", 0, "Trying " + mirror.replace("https://", "") + "...");
            Log.i(TAG, "Downloading rootfs from: " + downloadUrl);

            boolean downloadOk = false;
            for (int attempt = 1; attempt <= MAX_RETRIES; attempt++) {
                try {
                    HttpURLConnection conn = (HttpURLConnection) new URL(downloadUrl).openConnection();
                    conn.setConnectTimeout(10000);
                    conn.setReadTimeout(30000);
                    conn.setRequestProperty("User-Agent", userAgent());

                    int responseCode = conn.getResponseCode();
                    if (responseCode != 200) {
                        conn.disconnect();
                        throw new IOException("HTTP " + responseCode);
                    }

                    long totalBytes = conn.getContentLengthLong();

                    // Clear any partial file from previous attempt
                    if (archiveFile.exists()) archiveFile.delete();

                    long bytesSoFar = 0;
                    try (InputStream in = conn.getInputStream();
                         FileOutputStream out = new FileOutputStream(archiveFile)) {
                        byte[] buf = new byte[8192];
                        int n;
                        int lastProgress = -1;
                        long progressTotal = totalBytes > 0 ? totalBytes : 2_000_000; // fallback estimate for the bar only
                        while ((n = in.read(buf)) != -1) {
                            out.write(buf, 0, n);
                            bytesSoFar += n;
                            int pct = (int) (bytesSoFar * 40 / progressTotal); // 0-40% for download
                            if (pct != lastProgress) {
                                lastProgress = pct;
                                emitProgress("downloading", Math.min(pct, 40),
                                    "Downloading... " + (bytesSoFar / 1024) + "KB" + (totalBytes > 0 ? " / " + (totalBytes / 1024) + "KB" : ""));
                            }
                        }
                    }
                    conn.disconnect();

                    // Integrity check 1: the server told us how big the file
                    // should be — hold it to that. A short read here used to
                    // be treated as a clean success.
                    if (totalBytes > 0 && bytesSoFar != totalBytes) {
                        throw new IOException("Truncated download: got " + bytesSoFar + " of " + totalBytes + " bytes");
                    }
                    // Integrity check 2: a gzip stream starts with the magic
                    // bytes 0x1f 0x8b. Cheap sanity check that catches mirrors
                    // serving an HTML error page (still HTTP 200) or a
                    // zero-length/corrupt file before we waste time untarring it.
                    if (!looksLikeGzip(archiveFile)) {
                        throw new IOException("Downloaded file is not a valid gzip archive (got " + archiveFile.length() + " bytes)");
                    }

                    downloadOk = true;
                    break;
                } catch (Exception e) {
                    lastError = e;
                    Log.w(TAG, "Attempt " + attempt + "/" + MAX_RETRIES + " failed for " + mirror + ": " + e.getMessage());
                    if (attempt < MAX_RETRIES) {
                        emitProgress("downloading", 0, "Retry " + attempt + "/" + MAX_RETRIES + "...");
                        try { Thread.sleep(RETRY_DELAY_MS); } catch (InterruptedException ignored) {}
                    }
                }
            }
            if (!downloadOk) continue; // exhausted retries on this mirror — try the next one

            emitProgress("downloading", 40, "Download complete — " + (archiveFile.length() / 1024) + "KB");
            Log.i(TAG, "Rootfs downloaded: " + archiveFile.length() + " bytes");

            try {
                if (stagingDir.exists()) GIATerminalService.deleteRecursive(stagingDir);
                stagingDir.mkdirs();
                extractAndVerify(archiveFile, stagingDir, isUbuntu);
                GIATerminalService.replaceRootfs(stagingDir, rootfsDir, terminalDir, osId);
                return; // success
            } catch (Exception e) {
                lastError = e;
                Log.w(TAG, "Extraction/verification failed for " + mirror + ": " + e.getMessage() + " — trying next mirror");
                if (stagingDir.exists()) GIATerminalService.deleteRecursive(stagingDir);
                archiveFile.delete();
            }
        }

        String errMsg = lastError != null ? lastError.getMessage() : "unknown error";
        emitProgress("error", 0, "Error: " + errMsg);
        throw new IOException("Could not install rootfs from any mirror: " + errMsg);
    }

    private static boolean looksLikeGzip(File f) {
        if (f.length() < 2) return false;
        try (InputStream in = new FileInputStream(f)) {
            int b1 = in.read();
            int b2 = in.read();
            return b1 == 0x1f && b2 == 0x8b;
        } catch (IOException e) {
            return false;
        }
    }

    /** Extract archiveFile into rootfsDir and verify it produced a bootable rootfs. Throws on any failure. */
    private void extractAndVerify(File archiveFile, File rootfsDir, boolean isUbuntu) throws IOException {
        // Step 2: Extract tar.gz
        emitProgress("extracting", 41, "Extracting rootfs...");
        if (rootfsDir.exists() && rootfsDir.listFiles() != null && rootfsDir.listFiles().length > 0) {
            GIATerminalService.deleteRecursive(rootfsDir);
            rootfsDir.mkdirs();
        }

        List<String[]> failedSymlinks = new java.util.ArrayList<>();
        GIATerminalService.untar(archiveFile, rootfsDir, failedSymlinks);
        archiveFile.delete();
        emitProgress("extracting", 60, "Extraction complete");
        Log.i(TAG, "Rootfs extracted to " + rootfsDir.getAbsolutePath());

        // Step 3: Materialize broken symlinks
        emitProgress("materializing", 61, "Fixing symlinks...");
        GIATerminalService.materializeSymlinks(rootfsDir, failedSymlinks);
        // Safety net: guarantee /bin/sh and /usr/bin/env exist even if
        // symlink resolution missed them for any reason
        GIATerminalService.ensureCriticalBinaries(rootfsDir);
        emitProgress("materializing", 70, "Symlinks fixed");

        // Step 4: Post-extraction hardening
        File busybox = new File(rootfsDir, "bin/busybox");
        if (busybox.exists()) busybox.setExecutable(true, false);
        File homeDir = new File(rootfsDir, "root");
        if (!homeDir.exists()) homeDir.mkdirs();
        File resolv = new File(rootfsDir, "etc/resolv.conf");
        if (!resolv.exists()) {
            resolv.getParentFile().mkdirs();
            try (FileOutputStream fos = new FileOutputStream(resolv)) {
                fos.write("nameserver 8.8.8.8\nnameserver 1.1.1.1\n".getBytes());
            }
        }
        emitProgress("materializing", 80, "Hardening rootfs...");

        // Step 5: Verify rootfs has critical binaries (skip proot package install —
        // do that from the Packages tab instead, since proot during setup is fragile)
        emitProgress("installing", 81, "Verifying rootfs integrity...");

        // Debug: log what's actually in the rootfs
        // For Ubuntu, busybox doesn't exist — /bin/sh is dash/bash
        File busyboxCheck = new File(rootfsDir, "bin/busybox");
        File shCheck = new File(rootfsDir, "bin/sh");
        File envCheck = new File(rootfsDir, "usr/bin/env");
        File binDir = new File(rootfsDir, "bin");
        Log.i(TAG, "Rootfs verification: busybox=" + busyboxCheck.exists()
            + " sh=" + shCheck.exists() + " env=" + envCheck.exists());
        if (binDir.exists() && binDir.listFiles() != null) {
            Log.i(TAG, "bin/ contents: " + java.util.Arrays.toString(binDir.list()));
        }

        // Call ensureCriticalBinaries a second time as final safety net
        // (in case the first pass had a timing issue)
        GIATerminalService.ensureCriticalBinaries(rootfsDir);
        boolean hasBusybox = busyboxCheck.exists();
        boolean hasSh = shCheck.exists();
        boolean hasEnv = envCheck.exists();

        // For Ubuntu: busybox doesn't exist, just need /bin/sh and /usr/bin/env
        // For Alpine: busybox is required, sh and env are symlinks to it
        if (hasBusybox && (!hasSh || !hasEnv)) {
            emitProgress("installing", 85, "Fixing missing symlinks...");
            // Last-ditch manual fix with explicit error logging
            if (!hasSh) {
                shCheck.getParentFile().mkdirs();
                try {
                    GIATerminalService.copyFile(busyboxCheck, shCheck);
                    shCheck.setExecutable(true, false);
                    hasSh = shCheck.exists();
                    Log.i(TAG, "Manual /bin/sh fix: exists=" + shCheck.exists() + " len=" + shCheck.length());
                } catch (IOException e) {
                    Log.e(TAG, "Failed to create /bin/sh: " + e.getMessage(), e);
                }
            }
            if (!hasEnv) {
                File usrBin = envCheck.getParentFile();
                if (usrBin != null) usrBin.mkdirs();
                try {
                    GIATerminalService.copyFile(busyboxCheck, envCheck);
                    envCheck.setExecutable(true, false);
                    hasEnv = envCheck.exists();
                    Log.i(TAG, "Manual /usr/bin/env fix: exists=" + envCheck.exists() + " len=" + envCheck.length());
                } catch (IOException e) {
                    Log.e(TAG, "Failed to create /usr/bin/env: " + e.getMessage(), e);
                }
            }
        } else if (!hasBusybox && !hasSh) {
            // Ubuntu fallback: copy dash to /bin/sh if missing
            File dash = new File(rootfsDir, "bin/dash");
            File bash = new File(rootfsDir, "bin/bash");
            File shellSrc = dash.exists() ? dash : (bash.exists() ? bash : null);
            if (shellSrc != null) {
                shCheck.getParentFile().mkdirs();
                try {
                    GIATerminalService.copyFile(shellSrc, shCheck);
                    shCheck.setExecutable(true, false);
                    Log.i(TAG, "Ubuntu fallback: copied " + shellSrc.getName() + " to /bin/sh");
                } catch (IOException e) {
                    Log.e(TAG, "Failed to create /bin/sh from dash/bash: " + e.getMessage(), e);
                }
            }
        }

        emitProgress("installing", 95, "Rootfs verified");

        // Step 6: Final verification
        emitProgress("verifying", 96, "Verifying installation...");
        // For Ubuntu: busybox doesn't exist — just need /bin/sh and /usr/bin/env
        // For Alpine: need busybox, /bin/sh, /usr/bin/env
        boolean ok;
        if (isUbuntu) {
            ok = shCheck.exists() && shCheck.length() > 0 && envCheck.exists() && envCheck.length() > 0;
            if (!ok) {
                // Try copying dash/bash to /bin/sh one more time
                File dash = new File(rootfsDir, "bin/dash");
                File bash = new File(rootfsDir, "bin/bash");
                if (dash.exists()) { GIATerminalService.copyFile(dash, shCheck); ok = shCheck.exists(); }
                else if (bash.exists()) { GIATerminalService.copyFile(bash, shCheck); ok = shCheck.exists(); }
                if (ok) ok = envCheck.exists() && envCheck.length() > 0;
            }
        } else {
            ok = GIATerminalService.rootfsHasCriticalBinaries(rootfsDir);
        }
        if (ok) {
            File marker = new File(rootfsDir, ".gia-rootfs-ok");
            marker.createNewFile();
            String osLabel = isUbuntu ? "Ubuntu" : "Alpine";
            emitProgress("ready", 100, osLabel + " terminal installed and ready! Use the Packages tab to install tools.");
            Log.i(TAG, "On-device " + osLabel + " rootfs setup complete");
        } else {
            // List what we DO have for debugging
            String missing = "";
            if (!isUbuntu && !busyboxCheck.exists()) missing += "busybox ";
            if (!shCheck.exists()) missing += "/bin/sh ";
            if (!envCheck.exists()) missing += "/usr/bin/env ";
            Log.e(TAG, "Rootfs verification failed — missing: " + missing);
            emitProgress("error", 0, "Rootfs extraction incomplete — missing: " + missing.trim());
            throw new IOException("Rootfs extraction incomplete — missing: " + missing.trim());
        }
    }

    /**
     * Install a package using the package manager belonging to the installed
     * rootfs. Ubuntu must not receive Alpine's apk commands.
     */
    @PluginMethod
    public void installPackage(PluginCall call) {
        String packageName = call.getString("packageName");
        if (packageName == null || packageName.isEmpty()) {
            call.reject("packageName is required");
            return;
        }
        runProotCommand(call, currentRootfsPath(), packageManagerCommand("add", packageName), 900000);
    }

    /**
     * Remove an Alpine package.
     */
    @PluginMethod
    public void removePackage(PluginCall call) {
        String packageName = call.getString("packageName");
        if (packageName == null || packageName.isEmpty()) {
            call.reject("packageName is required");
            return;
        }
        runProotCommand(call, currentRootfsPath(), packageManagerCommand("remove", packageName), 60000);
    }

    /**
     * Search for available Alpine packages.
     */
    @PluginMethod
    public void searchPackages(PluginCall call) {
        String query = call.getString("query", "");
        runProotCommand(call, currentRootfsPath(), packageManagerCommand("search", query), 30000);
    }

    /**
     * List currently installed Alpine packages.
     */
    @PluginMethod
    public void listInstalledPackages(PluginCall call) {
        runProotCommand(call, currentRootfsPath(), packageManagerCommand("list", ""), 15000);
    }

    /**
     * Update Alpine package index.
     */
    @PluginMethod
    public void updatePackageIndex(PluginCall call) {
        runProotCommand(call, currentRootfsPath(), packageManagerCommand("update", ""), 120000);
    }

    private String packageManagerCommand(String operation, String value) {
        boolean ubuntu = "ubuntu".equalsIgnoreCase(readInstalledOs());
        if (!ubuntu) {
            if ("add".equals(operation)) return "apk add --no-cache " + value;
            if ("remove".equals(operation)) return "apk del " + value;
            if ("search".equals(operation)) return "apk search " + value;
            if ("list".equals(operation)) return "apk list --installed 2>/dev/null | sort";
            return "apk update";
        }
        if ("add".equals(operation)) return "DEBIAN_FRONTEND=noninteractive apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y " + value.replace("py3-pip", "python3-pip").replace("build-base", "build-essential");
        if ("remove".equals(operation)) return "DEBIAN_FRONTEND=noninteractive apt-get remove -y " + value.replace("py3-pip", "python3-pip").replace("build-base", "build-essential");
        if ("search".equals(operation)) return "apt-cache search " + value;
        if ("list".equals(operation)) return "dpkg-query -W -f='${Package} ${Version}\\n' 2>/dev/null | sort";
        return "DEBIAN_FRONTEND=noninteractive apt-get update";
    }

    private String readInstalledOs() {
        String detected = GIATerminalService.detectRootfsOs(new File(currentRootfsPath()));
        if (!"unknown".equals(detected)) return detected;

        File marker = new File(getContext().getFilesDir(), "terminal/installed-os.txt");
        if (!marker.exists()) return "alpine";
        try {
            String value = new String(java.nio.file.Files.readAllBytes(marker.toPath())).trim();
            return "ubuntu".equals(value) ? "ubuntu" : "alpine";
        } catch (Exception ignored) {
            return "alpine";
        }
    }

    private void runProotCommand(PluginCall call, String rootfsPath, String cmd, int timeout) {
        new Thread(() -> {
            try {
                Context ctx = getContext();
                String prootPath = GIATerminalService.resolveProotPath(ctx);
                File prootTmpDir = new File(ctx.getCacheDir(), "proot-tmp");
                prootTmpDir.mkdirs();
                java.util.List<String> args = GIATerminalService.buildProotArgs(
                    prootPath, rootfsPath, prootTmpDir.getAbsolutePath(), cmd);
                ProcessBuilder pb = new ProcessBuilder(args);
                pb.directory(new File(rootfsPath).getParentFile());
                pb.redirectErrorStream(true);
                GIATerminalService.configureProotEnvironment(pb, ctx, prootTmpDir);
                Process proc = pb.start();
                StringBuilder output = new StringBuilder();
                Thread reader = new Thread(() -> {
                    try (InputStream in = proc.getInputStream()) {
                        byte[] buf = new byte[4096];
                        int n;
                        while ((n = in.read(buf)) != -1) {
                            output.append(new String(buf, 0, n));
                        }
                    } catch (IOException ignored) {}
                });
                reader.start();
                boolean finished = proc.waitFor(timeout, java.util.concurrent.TimeUnit.MILLISECONDS);
                reader.join(3000);
                int exitCode = finished ? proc.exitValue() : -1;
                if (!finished) proc.destroyForcibly();

                JSObject result = new JSObject();
                result.put("output", output.toString());
                result.put("exitCode", exitCode);
                call.resolve(result);
            } catch (Exception e) {
                call.reject("Command failed: " + e.getMessage(), e);
            }
        }, "pkg-cmd").start();
    }

    /**
     * Get the status of the on-device terminal installation.
     */
    @PluginMethod
    public void getSetupStatus(PluginCall call) {
        Context ctx = getContext();
        File terminalDir = new File(ctx.getFilesDir(), "terminal");
        File rootfsDir;
        try {
            rootfsDir = GIATerminalService.resolveRootfsDir(terminalDir);
        } catch (IOException e) {
            call.reject("Could not resolve terminal installation: " + e.getMessage(), e);
            return;
        }
        File busybox = new File(rootfsDir, "bin/busybox");
        File sh = new File(rootfsDir, "bin/sh");

        // Verify the binaries proot actually needs instead of trusting a
        // sentinel file. The old marker + /bin/sh check reported "installed"
        // for a rootfs whose busybox/env/libz had been removed, and required a
        // separate path to special-case Ubuntu (which has no busybox).
        boolean installed = GIATerminalService.rootfsHasCriticalBinaries(rootfsDir);

        String installedOs = GIATerminalService.detectRootfsOs(rootfsDir);
        if ("unknown".equals(installedOs)) {
            File osMarker = new File(terminalDir, "installed-os.txt");
            if (osMarker.exists()) {
                try {
                    byte[] bytes = java.nio.file.Files.readAllBytes(osMarker.toPath());
                    String val = new String(bytes).trim();
                    if (val.equals("ubuntu") || val.equals("alpine")) installedOs = val;
                } catch (Exception ignored) { /* fall through to heuristic below */ }
            }
        }
        if (installedOs.equals("unknown") && installed) {
            // Marker predates this fix (installed by an older build) --
            // infer from the one real structural difference between the two.
            installedOs = busybox.exists() ? "alpine" : "ubuntu";
        }

        long rootfsSize = getDirSize(rootfsDir);

        JSObject result = new JSObject();
        result.put("installed", installed);
        result.put("rootfsPath", rootfsDir.getAbsolutePath());
        result.put("rootfsSizeBytes", rootfsSize);
        result.put("hasBusybox", busybox.exists());
        result.put("hasShell", sh.exists());
        result.put("os", installedOs);
        result.put("hasAlpine", GIATerminalService.hasInstalledDistro(terminalDir, "alpine"));
        result.put("hasUbuntu", GIATerminalService.hasInstalledDistro(terminalDir, "ubuntu"));
        call.resolve(result);
    }

    private long getDirSize(File dir) {
        if (!dir.exists()) return 0;
        long size = 0;
        File[] files = dir.listFiles();
        if (files != null) {
            for (File f : files) {
                if (f.isDirectory()) size += getDirSize(f);
                else size += f.length();
            }
        }
        return size;
    }

    private void emitProgress(String phase, int progress, String message) {
        JSObject data = new JSObject();
        data.put("phase", phase);
        data.put("progress", progress);
        data.put("message", message);
        data.put("timestamp", System.currentTimeMillis());
        notifyListeners("rootfsProgress", data);
    }

    @Override
    protected void handleOnDestroy() {
        super.handleOnDestroy();
        Log.i(TAG, "GIATerminalPlugin destroyed");
    }
}
