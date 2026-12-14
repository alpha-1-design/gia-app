package com.alpha1studio.gia;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import java.io.File;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.Test;

public class GIATerminalRootfsTest {

    @Test
    public void migratesLegacyRootfsWithoutLosingWorkspaceFiles() throws Exception {
        Path terminal = Files.createTempDirectory("gia-terminal-migration");
        try {
            Path legacy = terminal.resolve("rootfs");
            Files.createDirectories(legacy.resolve("etc"));
            Files.createDirectories(legacy.resolve("bin"));
            Files.createDirectories(legacy.resolve("usr/bin"));
            Files.createDirectories(legacy.resolve("workspace/projects"));
            write(legacy.resolve("etc/alpine-release"), "3.21.0");
            Files.write(legacy.resolve("bin/busybox"), new byte[] { 1 });
            Files.write(legacy.resolve("bin/sh"), new byte[] { 1 });
            Files.write(legacy.resolve("usr/bin/env"), new byte[] { 1 });
            write(legacy.resolve("workspace/projects/keep.txt"), "preserve me");

            File active = GIATerminalService.resolveRootfsDir(terminal.toFile());

            assertEquals(terminal.resolve("rootfs-alpine").toFile(), active);
            assertFalse(Files.exists(legacy));
            assertEquals("preserve me", read(active.toPath().resolve("workspace/projects/keep.txt")));
            assertEquals("alpine", read(terminal.resolve("installed-os.txt")));
        } finally {
            deleteTree(terminal);
        }
    }

    @Test
    public void resolvesTheSelectedDistroWithoutReplacingEitherInstall() throws Exception {
        Path terminal = Files.createTempDirectory("gia-terminal-selection");
        try {
            Path alpine = terminal.resolve("rootfs-alpine");
            Path ubuntu = terminal.resolve("rootfs-ubuntu");
            Files.createDirectories(alpine.resolve("etc"));
            Files.createDirectories(alpine.resolve("bin"));
            Files.createDirectories(alpine.resolve("usr/bin"));
            Files.createDirectories(ubuntu.resolve("etc"));
            Files.createDirectories(ubuntu.resolve("bin"));
            Files.createDirectories(ubuntu.resolve("usr/bin"));
            write(alpine.resolve("etc/alpine-release"), "3.21.0");
            write(ubuntu.resolve("etc/os-release"), "ID=ubuntu\n");
            write(alpine.resolve("workspace.txt"), "alpine data");
            write(ubuntu.resolve("workspace.txt"), "ubuntu data");

            write(terminal.resolve("installed-os.txt"), "ubuntu");
            assertEquals(ubuntu.toFile(), GIATerminalService.resolveRootfsDir(terminal.toFile()));

            write(terminal.resolve("installed-os.txt"), "alpine");
            assertEquals(alpine.toFile(), GIATerminalService.resolveRootfsDir(terminal.toFile()));
            assertTrue(Files.exists(alpine.resolve("workspace.txt")));
            assertTrue(Files.exists(ubuntu.resolve("workspace.txt")));
        } finally {
            deleteTree(terminal);
        }
    }

    @Test
    public void restoresPreviousRootfsAfterInterruptedReplacement() throws Exception {
        Path terminal = Files.createTempDirectory("gia-terminal-recovery");
        try {
            Path backup = terminal.resolve("rootfs-alpine.previous");
            Files.createDirectories(backup.resolve("etc"));
            Files.createDirectories(backup.resolve("bin"));
            Files.createDirectories(backup.resolve("usr/bin"));
            write(backup.resolve("etc/alpine-release"), "3.21.0");
            Files.write(backup.resolve("bin/busybox"), new byte[] { 1 });
            Files.write(backup.resolve("bin/sh"), new byte[] { 1 });
            Files.write(backup.resolve("usr/bin/env"), new byte[] { 1 });
            write(backup.resolve("workspace.txt"), "survives recovery");
            write(terminal.resolve("installed-os.txt"), "alpine");

            File active = GIATerminalService.resolveRootfsDir(terminal.toFile());

            assertEquals(terminal.resolve("rootfs-alpine").toFile(), active);
            assertTrue(Files.exists(active.toPath().resolve("workspace.txt")));
            assertFalse(Files.exists(backup));
        } finally {
            deleteTree(terminal);
        }
    }

    @Test
    public void failedReplacementRestoresTheExistingRootfs() throws Exception {
        Path terminal = Files.createTempDirectory("gia-terminal-replace");
        try {
            Path rootfs = terminal.resolve("rootfs-alpine");
            Files.createDirectories(rootfs);
            write(rootfs.resolve("workspace.txt"), "keep existing data");
            Path missingStage = terminal.resolve("rootfs-alpine.installing");

            try {
                GIATerminalService.replaceRootfs(
                    missingStage.toFile(), rootfs.toFile(), terminal.toFile(), "alpine");
                fail("expected replacement of a missing staging directory to fail");
            } catch (java.io.IOException expected) {
                assertTrue(expected.getMessage().contains("activate"));
            }

            assertTrue(Files.exists(rootfs.resolve("workspace.txt")));
            assertEquals("keep existing data", read(rootfs.resolve("workspace.txt")));
            assertFalse(Files.exists(terminal.resolve("rootfs-alpine.previous")));
        } finally {
            deleteTree(terminal);
        }
    }

    @Test
    public void successfulReplacementActivatesTheNewDistro() throws Exception {
        Path terminal = Files.createTempDirectory("gia-terminal-activate");
        try {
            Path rootfs = terminal.resolve("rootfs-ubuntu");
            Path staging = terminal.resolve("rootfs-ubuntu.installing");
            Files.createDirectories(rootfs);
            Files.createDirectories(staging);
            write(rootfs.resolve("old.txt"), "old");
            write(staging.resolve("new.txt"), "new");

            GIATerminalService.replaceRootfs(staging.toFile(), rootfs.toFile(), terminal.toFile(), "ubuntu");

            assertTrue(Files.exists(rootfs.resolve("new.txt")));
            assertFalse(Files.exists(rootfs.resolve("old.txt")));
            assertFalse(Files.exists(terminal.resolve("rootfs-ubuntu.previous")));
            assertEquals("ubuntu", read(terminal.resolve("installed-os.txt")));
        } finally {
            deleteTree(terminal);
        }
    }

    // java.nio.file.Files#writeString/readString are Java 11+ and absent from
    // the Android compile classpath, so unit tests must use the Java 8 API.
    private static void write(Path path, String content) throws Exception {
        Files.createDirectories(path.getParent());
        Files.write(path, content.getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    private static String read(Path path) throws Exception {
        return new String(Files.readAllBytes(path), java.nio.charset.StandardCharsets.UTF_8);
    }

    private static void deleteTree(Path root) throws Exception {
        if (!Files.exists(root)) return;
        try (java.util.stream.Stream<Path> paths = Files.walk(root)) {
            paths.sorted(java.util.Comparator.reverseOrder()).forEach(path -> {
                try {
                    Files.deleteIfExists(path);
                } catch (Exception e) {
                    throw new RuntimeException(e);
                }
            });
        }
    }
}
