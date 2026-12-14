/**
 * SandboxSetupPanel — On-device terminal setup and package manager.
 *
 * Kai 9000-style: structured sections, full install option, workspace folders,
 * per-session terminal with persistent scrollback.
 */

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Download, Terminal, Package, Search, Trash2, RefreshCw,
  CheckCircle2, Loader2, FolderOpen, HardDrive, Cpu,
  ChevronDown, ChevronRight, Zap, Settings, Box,
} from 'lucide-react';
import { useSandboxSetup } from '../hooks/useSandboxSetup';
import { useMCPStore, type MCPConnectionState } from '../store/useMCPStore';
import MCPManager from '../services/MCPManager';
import ShellPanel from './ShellPanel';
import { runFullInstall, runUpdatePackages, parseInstalledPackageNames, tailOutput, confirmPackageInstalled, toDistroPackage } from '../services/terminalInstall';

type Tab = 'system' | 'shell' | 'packages' | 'workspace' | 'mcp';

interface DirEntry {
  name: string;
  kind: 'dir' | 'file';
}

const shellQuote = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;

// ---------------------------------------------------------------------------
// Package categories (Kai-style grouped sections)
// ---------------------------------------------------------------------------

const PACKAGE_SECTIONS = [
  {
    title: 'Languages & Runtimes',
    icon: Cpu,
    packages: [
      { name: 'python3', label: 'Python 3', desc: 'Interpreter + pip' },
      { name: 'py3-pip', label: 'pip', desc: 'Python package manager' },
      { name: 'nodejs', label: 'Node.js', desc: 'JavaScript runtime' },
      { name: 'npm', label: 'npm', desc: 'Node package manager' },
      { name: 'go', label: 'Go', desc: 'Go programming language' },
      { name: 'perl', label: 'Perl', desc: 'Perl interpreter' },
      { name: 'php83', label: 'PHP 8.3', desc: 'PHP interpreter' },
      { name: 'ruby', label: 'Ruby', desc: 'Ruby interpreter' },
    ],
  },
  {
    title: 'Dev Tools',
    icon: Settings,
    packages: [
      { name: 'git', label: 'Git', desc: 'Version control' },
      { name: 'build-base', label: 'Build Tools', desc: 'gcc, g++, make, libc-dev' },
      { name: 'openssh', label: 'OpenSSH', desc: 'SSH client & server' },
      { name: 'vim', label: 'Vim', desc: 'Text editor' },
      { name: 'nano', label: 'Nano', desc: 'Simple text editor' },
      { name: 'bash', label: 'Bash', desc: 'Bourne Again Shell' },
      { name: 'sudo', label: 'Sudo', desc: 'Run as root' },
      { name: 'strace', label: 'strace', desc: 'System call tracer' },
    ],
  },
  {
    title: 'Networking & Web',
    icon: Box,
    packages: [
      { name: 'curl', label: 'cURL', desc: 'HTTP requests' },
      { name: 'wget', label: 'wget', desc: 'File downloader' },
      { name: 'nmap', label: 'Nmap', desc: 'Network scanner' },
      { name: 'bind-tools', label: 'DNS Tools', desc: 'dig, nslookup' },
      { name: 'net-tools', label: 'Net Tools', desc: 'ifconfig, netstat' },
      { name: 'openssl', label: 'OpenSSL', desc: 'TLS/SSL toolkit' },
      { name: 'httpie', label: 'HTTPie', desc: 'User-friendly HTTP client' },
    ],
  },
  {
    title: 'Data & Storage',
    icon: HardDrive,
    packages: [
      { name: 'sqlite', label: 'SQLite', desc: 'Embedded database' },
      { name: 'redis', label: 'Redis', desc: 'In-memory data store' },
      { name: 'jq', label: 'jq', desc: 'JSON processor' },
      { name: 'ripgrep', label: 'Ripgrep', desc: 'Fast text search' },
      { name: 'fd', label: 'fd', desc: 'Fast find' },
    ],
  },
  {
    title: 'Media & Files',
    icon: FolderOpen,
    packages: [
      { name: 'ffmpeg', label: 'FFmpeg', desc: 'Audio/video processing' },
      { name: 'imagemagick', label: 'ImageMagick', desc: 'Image processing' },
      { name: 'tree', label: 'Tree', desc: 'Directory tree viewer' },
      { name: 'zip', label: 'zip', desc: 'ZIP archiver' },
      { name: 'unzip', label: 'unzip', desc: 'ZIP extractor' },
      { name: 'rsync', label: 'rsync', desc: 'File sync' },
      'aria2', 'lsof',
    ],
  },
];

// Workspace folders to create on setup
const WORKSPACE_FOLDERS = [
  { path: 'projects', label: 'Projects', desc: 'Your code projects' },
  { path: 'downloads', label: 'Downloads', desc: 'Downloaded files' },
  { path: 'scripts', label: 'Scripts', desc: 'Shell scripts & automation' },
  { path: 'documents', label: 'Documents', desc: 'Text files & notes' },
  { path: 'data', label: 'Data', desc: 'Datasets & databases' },
  { path: 'tools', label: 'Tools', desc: 'Custom binaries & tools' },
];

const MCP_SUGGESTIONS = [
  { name: 'filesystem', label: 'Filesystem', desc: 'Read/write local files', url: 'https://github.com/modelcontextprotocol/servers/tree/main/src/filesystem' },
  { name: 'github', label: 'GitHub', desc: 'GitHub API integration', url: 'https://github.com/modelcontextprotocol/servers/tree/main/src/github' },
  { name: 'postgres', label: 'PostgreSQL', desc: 'Database queries', url: 'https://github.com/modelcontextprotocol/servers/tree/main/src/postgres' },
  { name: 'brave-search', label: 'Brave Search', desc: 'Web search via Brave API', url: 'https://github.com/modelcontextprotocol/servers/tree/main/src/brave-search' },
  { name: 'memory', label: 'Memory', desc: 'Persistent knowledge graph', url: 'https://github.com/modelcontextprotocol/servers/tree/main/src/memory' },
  { name: 'puppeteer', label: 'Puppeteer', desc: 'Browser automation', url: 'https://github.com/modelcontextprotocol/servers/tree/main/src/puppeteer' },
  { name: 'sqlite', label: 'SQLite MCP', desc: 'Local SQLite database', url: 'https://github.com/modelcontextprotocol/servers/tree/main/src/sqlite' },
  { name: 'fetch', label: 'Fetch', desc: 'HTTP fetching with rendering', url: 'https://github.com/modelcontextprotocol/servers/tree/main/src/fetch' },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function SandboxSetupPanel() {
  const {
    isNative, setupStatus, phase, progress, log,
    isInstalling, pkgInstalling,
    appendLog, startSetup, execCommand, installPackage, removePackage, searchPackages,
    listInstalledPackages,
  } = useSandboxSetup();

  const [tab, setTab] = useState<Tab>('system');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<string[]>([]);
  const [installedPkgs, setInstalledPkgs] = useState<string[]>([]);
  const [expandedSections, setExpandedSections] = useState<Set<number>>(new Set([0]));
  const [fullInstalling, setFullInstalling] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [updateResult, setUpdateResult] = useState<{ ok: boolean; summary: string } | null>(null);
  const [fullInstallProgress, setFullInstallProgress] = useState('');
  const [fullInstallFailures, setFullInstallFailures] = useState<string[]>([]);
  const [pkgError, setPkgError] = useState<string | null>(null);
  const [selectedOS, setSelectedOS] = useState<'alpine' | 'ubuntu'>('alpine');
  const [workspaceInfo, setWorkspaceInfo] = useState<Record<string, { exists: boolean; count: number }>>({});
  const [workspaceInfoLoading, setWorkspaceInfoLoading] = useState(false);
  const [mcpBusy, setMcpBusy] = useState<string | null>(null);
  const [dirPath, setDirPath] = useState('');
  const [dirEntries, setDirEntries] = useState<DirEntry[]>([]);
  const [dirLoading, setDirLoading] = useState(false);
  const [dirError, setDirError] = useState<string | null>(null);

  const mcpServers = useMCPStore((s) => s.servers);
  const mcpConnections = useMCPStore((s) => s.connections);
  const addMCPServer = useMCPStore((s) => s.addServer);
  const removeMCPServer = useMCPStore((s) => s.removeServer);

  const toggleMCP = useCallback(async (id: string) => {
    const conn = mcpConnections[id];
    const connected = conn?.status === 'connected' || conn?.status === 'connecting';
    setMcpBusy(id);
    try {
      if (connected) {
        await MCPManager.disconnect(id);
      } else {
        await MCPManager.connect(id);
      }
    } finally {
      setMcpBusy(null);
    }
  }, [mcpConnections]);

  const installSuggestedMCP = useCallback((suggestion: typeof MCP_SUGGESTIONS[number]) => {
    addMCPServer({
      name: suggestion.label,
      transport: 'sse',
      url: suggestion.url,
      command: '',
      args: [],
      enabled: true,
      autoConnect: false,
    });
  }, [addMCPServer]);

  const logRef = useRef<HTMLDivElement>(null);
  const rootfsBusy = isInstalling || fullInstalling || updating;
  const packageOs = setupStatus?.os === 'ubuntu' ? 'ubuntu' : 'alpine';

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [log]);

  // selectedOS used to only ever start at 'alpine' and had no way to reflect
  // reality once something was installed -- the OS picker was hidden entirely
  // in the installed state (see JSX below), so if you'd installed Ubuntu,
  // "Reinstall Rootfs" would silently reinstall Alpine instead (the unchanged
  // default), and there was no way to see or switch which distro was active.
  useEffect(() => {
    if (setupStatus?.os && setupStatus.os !== 'unknown') {
      setSelectedOS(setupStatus.os);
    }
  }, [setupStatus?.os]);

  // The workspace folder tiles used to be static labels with no connection
  // to what's actually on disk. Read real state instead: does each folder
  // exist, and how many entries does it have.
  const refreshWorkspaceInfo = useCallback(async (force = false) => {
    if (!force && !setupStatus?.installed) return;
    setWorkspaceInfoLoading(true);
    try {
      const cmd = WORKSPACE_FOLDERS.map(f =>
        `if [ -d /workspace/${f.path} ]; then echo "${f.path}:EXISTS:$(ls -1 /workspace/${f.path} 2>/dev/null | wc -l)"; else echo "${f.path}:MISSING:0"; fi`
      ).join('; ');
      const result = await execCommand(cmd, 10000);
      const info: Record<string, { exists: boolean; count: number }> = {};
      (result?.output || '').split('\n').forEach(line => {
        const m = line.trim().match(/^([\w-]+):(EXISTS|MISSING):(\d+)$/);
        if (m) info[m[1]] = { exists: m[2] === 'EXISTS', count: parseInt(m[3], 10) || 0 };
      });
      setWorkspaceInfo(info);
    } catch {
      // Leave workspaceInfo as-is (tiles fall back to "unknown" state) --
      // this is read-only diagnostic info, not worth surfacing an error for.
    } finally {
      setWorkspaceInfoLoading(false);
    }
  }, [execCommand, setupStatus?.installed]);

  useEffect(() => {
    if (tab === 'workspace') refreshWorkspaceInfo();
  }, [tab, refreshWorkspaceInfo]);

  // Real read-only directory browser over /workspace. Listings come from
  // `find -maxdepth 1` inside the rootfs rather than trusting the plugin's
  // capability set; names are printed with a leading . or d marker so a file
  // called "dir" can't be mistaken for a folder.
  const browseDir = useCallback(async (relPath: string) => {
    if (!setupStatus?.installed) return;
    setDirLoading(true);
    setDirError(null);
    setDirPath(relPath);
    try {
      const target = `/workspace${relPath ? `/${relPath}` : ''}`;
      const result = await execCommand(
        `if [ -d ${shellQuote(target)} ]; then find ${shellQuote(target)} -maxdepth 1 -mindepth 1 -printf '%y %f\\n' 2>/dev/null; else echo MISSING; fi`,
        10000,
      );
      const lines = (result?.output || '').split('\n').map(l => l.trim()).filter(Boolean);
      if (lines.includes('MISSING')) {
        setDirError('That folder does not exist yet.');
        setDirEntries([]);
      } else {
        const entries: DirEntry[] = lines
          .map(line => {
            const kind = line.startsWith('d') ? 'dir' as const : 'file' as const;
            return { kind, name: line.slice(2) };
          })
          .filter(e => e.name && e.name !== '.' && e.name !== '..')
          .sort((a, b) => (a.kind !== b.kind ? (a.kind === 'dir' ? -1 : 1) : a.name.localeCompare(b.name)));
        setDirEntries(entries);
      }
    } catch (e) {
      setDirError(e instanceof Error ? e.message : 'Could not read that folder');
      setDirEntries([]);
    } finally {
      setDirLoading(false);
    }
  }, [execCommand, setupStatus?.installed]);

  const refreshInstalled = useCallback(async () => {
    // The native plugin rejects every call while the rootfs is missing
    // (GIATerminalPlugin → call.reject). This runs on a bare tab click for
    // Packages/Files — it must never become an unhandled rejection, and the
    // tab has to open regardless.
    try {
      const result = await listInstalledPackages();
      if (result && result.exitCode === 0) {
        setInstalledPkgs(result.output.split('\n').filter(Boolean));
      }
    } catch {
      // Counts stay stale; the tab itself is unaffected.
    }
  }, [listInstalledPackages]);

  // A distro switch replaces every package on disk; never carry the previous
  // distro's installed-package list into the new one.
  useEffect(() => {
    setInstalledPkgs([]);
    setSearchResults([]);
    setUpdateResult(null);
  }, [setupStatus?.os]);

  // Refresh package truth whenever a verified rootfs appears or changes
  // distro. Without this, the System tab kept showing "Full Install" after a
  // restart (installedPkgs started empty) even though packages were present.
  useEffect(() => {
    if (!setupStatus?.installed) return;
    void refreshInstalled();
  }, [setupStatus?.installed, setupStatus?.os, refreshInstalled]);

  const toggleSection = useCallback((idx: number) => {
    setExpandedSections(prev => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx); else next.add(idx);
      return next;
    });
  }, []);

  // Full install handler — see services/terminalInstall.ts for the strategy
  // (single batched transaction, retries, verification against the package
  // database, and real error text instead of bare package names).
  const handleFullInstall = useCallback(async () => {
    setFullInstalling(true);
    setFullInstallFailures([]);
    setPkgError(null);
    try {
      const result = await runFullInstall({
        os: setupStatus?.os === 'ubuntu' ? 'ubuntu' : 'alpine',
        exec: execCommand,
        onProgress: setFullInstallProgress,
        onLog: appendLog,
      });
      setFullInstallFailures([
        ...result.warnings,
        ...result.failed.map(f => `${f.pkg}: ${f.reason}`),
      ]);
    } catch (e) {
      setFullInstallFailures([`Full install stopped unexpectedly: ${e instanceof Error ? e.message : String(e)}`]);
      setFullInstallProgress('Stopped — see below');
    } finally {
      await refreshInstalled();
      await refreshWorkspaceInfo();
      setFullInstalling(false);
    }
  }, [execCommand, appendLog, setupStatus?.os, refreshInstalled, refreshWorkspaceInfo]);

  // Update every already-installed package. There was previously no way to
  // do this at all — only one-way "install" buttons, nothing to check for or
  // apply updates afterward.
  const [updateProgress, setUpdateProgress] = useState('');
  const handleUpdatePackages = useCallback(async () => {
    setUpdating(true);
    setUpdateResult(null);
    try {
      const result = await runUpdatePackages({
        os: setupStatus?.os === 'ubuntu' ? 'ubuntu' : 'alpine',
        exec: execCommand,
        onProgress: setUpdateProgress,
        onLog: appendLog,
      });
      setUpdateResult({ ok: result.ok, summary: result.summary });
    } catch (e) {
      setUpdateResult({ ok: false, summary: e instanceof Error ? e.message : String(e) });
    } finally {
      await refreshInstalled();
      setUpdating(false);
    }
  }, [execCommand, appendLog, setupStatus?.os, refreshInstalled]);

  const handleRootfsAction = useCallback(async (os: 'alpine' | 'ubuntu', forceReinstall = false) => {
    setSelectedOS(os);
    setPkgError(null);
    setFullInstallFailures([]);
    setFullInstallProgress('');
    setUpdateResult(null);
    setInstalledPkgs([]);
    setSearchResults([]);
    setWorkspaceInfo({});

    await startSetup('aarch64', os, forceReinstall);

    // Re-read both regardless of success: a failed reinstall may have left the
    // old rootfs (and packages) intact, or removed it entirely.
    await refreshInstalled();
    await refreshWorkspaceInfo(true);
  }, [startSetup, refreshInstalled, refreshWorkspaceInfo]);

  // Single package install
  const handleInstall = useCallback(async (pkg: string) => {
    setPkgError(null);
    const r = await installPackage(toDistroPackage(pkg, packageOs));
    if (!r || r.exitCode !== 0) {
      // A non-zero exit isn't proof of failure under proot — check the package database.
      const actuallyInstalled = r ? await confirmPackageInstalled(execCommand, packageOs, pkg) : false;
      if (!actuallyInstalled) {
        setPkgError(`Couldn't install ${pkg}: ${tailOutput(r?.output) || 'no response from terminal'}`);
      }
    }
    await refreshInstalled();
  }, [installPackage, refreshInstalled, execCommand, packageOs]);

  const handleRemove = useCallback(async (pkg: string) => {
    await removePackage(toDistroPackage(pkg, packageOs));
    await refreshInstalled();
  }, [removePackage, refreshInstalled, packageOs]);

  // Search
  const handleSearch = useCallback(async () => {
    if (!searchQuery.trim()) return;
    const result = await searchPackages(searchQuery);
    if (result && result.exitCode === 0) {
      setSearchResults(result.output.split('\n').filter(Boolean));
    }
  }, [searchQuery, searchPackages]);

  // `apk list --installed` lines start with name-version-release, so compare
  // against parsed package names rather than string prefixes. On Ubuntu the
  // package database uses different names (build-essential, python3-pip,
  // sqlite3...), so map the catalog name before checking it.
  const installedNames = useMemo(() => parseInstalledPackageNames(installedPkgs.join('\n')), [installedPkgs]);
  const isPkgInstalled = useCallback((name: string) => installedNames.has(toDistroPackage(name, packageOs)), [installedNames, packageOs]);

  // Not native
  if (!isNative) {
    return (
      <div className="p-6 text-center">
        <Terminal className="w-12 h-12 mx-auto mb-3 opacity-40" />
        <h3 className="text-lg font-semibold mb-2">Terminal</h3>
        <p className="text-sm opacity-60">
          On-device terminal is available on Android.
          On web, GIA uses a sandbox server.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* ─── HEADER TABS ─── */}
      <div className="flex border-b border-white/10">
        {([
          { id: 'system' as Tab, icon: Cpu, label: 'System' },
          { id: 'shell' as Tab, icon: Terminal, label: 'Shell' },
          { id: 'packages' as Tab, icon: Package, label: 'Packages' },
          { id: 'workspace' as Tab, icon: FolderOpen, label: 'Files' },
          { id: 'mcp' as Tab, icon: Zap, label: 'MCPs' },
        ]).map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            onClick={() => { setTab(id); if (id === 'packages' || id === 'workspace') refreshInstalled(); }}
            className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-medium transition-colors ${
              tab === id ? 'text-purple-400 border-b-2 border-purple-400' : 'opacity-50 hover:opacity-80'
            }`}
          >
            <Icon size={14} />
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">

        {/* ═══════ SYSTEM TAB ═══════ */}
        {tab === 'system' && (
          <>
            {phase === 'error' && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3">
                <p className="text-xs text-red-300 leading-relaxed">
                  The last terminal install did not complete. Check Live Output below, then try again or reinstall.
                </p>
              </div>
            )}

            {/* Status */}
            {setupStatus?.installed && !isInstalling ? (
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="text-emerald-400" size={18} />
                  <span className="font-semibold text-emerald-300 text-sm">
                    {setupStatus.os === 'ubuntu' ? '🐧 Ubuntu 24.04' : '🏔 Alpine Linux'} Installed
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs opacity-70">
                  <div>Rootfs: {(setupStatus.rootfsSizeBytes / 1024 / 1024).toFixed(1)} MB</div>
                  <div>Shell: {setupStatus.hasShell ? '✓' : '✗'}</div>
                  <div>Busybox: {setupStatus.hasBusybox ? '✓' : '✗ (n/a on Ubuntu)'}</div>
                  <div>Path: ~/terminal/rootfs-{setupStatus.os === 'ubuntu' ? 'ubuntu' : 'alpine'}</div>
                </div>
                <button
                  onClick={() => handleRootfsAction(setupStatus.os === 'ubuntu' ? 'ubuntu' : 'alpine', true)}
                  disabled={rootfsBusy}
                  className="mt-1 text-xs text-emerald-400 hover:text-emerald-300 disabled:opacity-40 flex items-center gap-1"
                >
                  <RefreshCw size={12} className={isInstalling ? 'animate-spin' : ''} /> {isInstalling ? 'Installing...' : `Reinstall ${setupStatus.os === 'ubuntu' ? 'Ubuntu' : 'Alpine'}`}
                </button>

                {/* Switch distro -- was previously impossible once installed:
                    the whole picker below was hidden in this branch. */}
                <div className="pt-2 border-t border-white/10 space-y-2">
                  <div className="text-[10px] uppercase tracking-wide opacity-40">Switch Linux distribution</div>
                  <div className="flex rounded-xl overflow-hidden border border-white/10">
                    <button
                      onClick={() => setSelectedOS('alpine')}
                      className={`flex-1 py-2 text-xs font-semibold transition-colors ${
                        selectedOS === 'alpine' ? 'bg-purple-600 text-white' : 'bg-white/5 text-white/50 hover:text-white/70'
                      }`}
                    >
                      🏔 Alpine{setupStatus.hasAlpine ? ' ✓' : ''}
                    </button>
                    <button
                      onClick={() => setSelectedOS('ubuntu')}
                      className={`flex-1 py-2 text-xs font-semibold transition-colors ${
                        selectedOS === 'ubuntu' ? 'bg-orange-600 text-white' : 'bg-white/5 text-white/50 hover:text-white/70'
                      }`}
                    >
                      🐧 Ubuntu{setupStatus.hasUbuntu ? ' ✓' : ''}
                    </button>
                  </div>
                  {selectedOS !== setupStatus.os && (
                    <button
                      onClick={() => handleRootfsAction(selectedOS)}
                      disabled={rootfsBusy}
                      className="w-full text-xs rounded-lg py-2 bg-white/10 hover:bg-white/15 disabled:opacity-40 transition-colors"
                    >
                      {setupStatus[selectedOS === 'ubuntu' ? 'hasUbuntu' : 'hasAlpine']
                        ? `Switch to installed ${selectedOS === 'ubuntu' ? 'Ubuntu' : 'Alpine'}`
                        : `Install ${selectedOS === 'ubuntu' ? 'Ubuntu' : 'Alpine'}`}
                    </button>
                  )}
                </div>
              </div>
            ) : !isInstalling ? (
              <div className="space-y-3">
                {/* OS Selector */}
                <div className="flex rounded-xl overflow-hidden border border-white/10">
                  <button
                    onClick={() => setSelectedOS('alpine')}
                    className={`flex-1 py-2.5 text-xs font-semibold transition-colors ${
                      selectedOS === 'alpine'
                        ? 'bg-purple-600 text-white'
                        : 'bg-white/5 text-white/50 hover:text-white/70'
                    }`}
                  >
                    🏔 Alpine Linux
                  </button>
                  <button
                    onClick={() => setSelectedOS('ubuntu')}
                    className={`flex-1 py-2.5 text-xs font-semibold transition-colors ${
                      selectedOS === 'ubuntu'
                        ? 'bg-orange-600 text-white'
                        : 'bg-white/5 text-white/50 hover:text-white/70'
                    }`}
                  >
                    🐧 Ubuntu 24.04
                  </button>
                </div>
                <button
                  onClick={() => handleRootfsAction(selectedOS)}
                  disabled={isInstalling}
                  className={`w-full rounded-xl p-5 flex flex-col items-center gap-2 transition-colors ${
                    selectedOS === 'ubuntu'
                      ? 'bg-orange-600 hover:bg-orange-500 disabled:opacity-50'
                      : 'bg-purple-600 hover:bg-purple-500 disabled:opacity-50'
                  }`}
                >
                  <Download className="w-8 h-8" />
                  <span className="text-base font-bold">
                    Install {selectedOS === 'ubuntu' ? 'Ubuntu' : 'Alpine'}
                  </span>
                  <span className="text-xs opacity-70">
                    {selectedOS === 'ubuntu'
                      ? 'Ubuntu 24.04 — ~28MB download, full Debian-compatible package manager'
                      : 'Alpine Linux — ~3MB download, lightweight with apk package manager'
                    }
                  </span>
                </button>
              </div>
            ) : null}

            {/* Full Install — only until anything is installed; then Update Packages covers it */}
            {setupStatus?.installed && !fullInstalling && !rootfsBusy && installedPkgs.length === 0 && (
              <button
                onClick={handleFullInstall}
                className="w-full bg-violet-600/80 hover:bg-violet-500/80 rounded-xl p-4 flex items-center gap-3 transition-colors"
              >
                <Zap className="w-6 h-6 text-violet-300" />
                <div className="text-left">
                  <div className="text-sm font-bold">Full Install</div>
                  <div className="text-xs opacity-70">
                    Installs Python, Node.js, Git, build tools, and creates workspace folders
                  </div>
                </div>
              </button>
            )}

            {/* Full install progress */}
            {fullInstalling && (
              <div className="bg-violet-500/10 border border-violet-500/20 rounded-xl p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <Loader2 className="text-violet-400 animate-spin" size={16} />
                  <span className="text-sm font-medium text-violet-300">Installing packages...</span>
                </div>
                <p className="text-xs opacity-60 font-mono">{fullInstallProgress}</p>
              </div>
            )}

            {/* Full install failures — surfaced instead of silently swallowed */}
            {!fullInstalling && fullInstallFailures.length > 0 && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 space-y-1">
                <span className="text-sm font-medium text-red-300">Full install finished with errors</span>
                {fullInstallFailures.map((f, i) => (
                  <p key={i} className="text-xs opacity-70 font-mono break-words">{f}</p>
                ))}
              </div>
            )}

            {/* Update Packages — only once something is actually installed */}
            {setupStatus?.installed && installedPkgs.length > 0 && !updating && !rootfsBusy && (
              <button
                onClick={handleUpdatePackages}
                className="w-full bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl p-4 flex items-center gap-3 transition-colors"
              >
                <RefreshCw className="w-5 h-5" style={{ color: 'var(--gia-accent)' }} />
                <div className="text-left">
                  <div className="text-sm font-bold">Update Packages</div>
                  <div className="text-xs opacity-70">Check for and install the latest versions of everything you've installed</div>
                </div>
              </button>
            )}
            {updating && (
              <div className="bg-white/5 border border-white/10 rounded-xl p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <Loader2 className="animate-spin" size={16} style={{ color: 'var(--gia-accent)' }} />
                  <span className="text-sm font-medium" style={{ color: 'var(--gia-text)' }}>Updating packages...</span>
                </div>
                <p className="text-xs opacity-60 font-mono">{updateProgress}</p>
              </div>
            )}
            {!updating && updateResult && (
              <div className={`rounded-xl p-3 text-xs ${updateResult.ok ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-300' : 'bg-red-500/10 border border-red-500/20 text-red-300'}`}>
                {updateResult.summary}
              </div>
            )}

            {/* Progress bar */}
            {(phase === 'downloading' || phase === 'extracting' || phase === 'materializing' || phase === 'installing' || phase === 'verifying') && (
              <div className="space-y-2">
                <div className="bg-white/5 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-purple-500 to-violet-400 transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs opacity-50">
                  <span className="capitalize">{phase}</span>
                  <span>{progress}%</span>
                </div>
              </div>
            )}

            {/* Live output */}
            {log.length > 0 && (
              <div className="bg-black/30 rounded-xl overflow-hidden">
                <div className="px-4 py-2 text-xs font-medium opacity-50 flex items-center gap-1.5">
                  <Terminal size={12} /> Live Output
                </div>
                <div
                  ref={logRef}
                  className="max-h-56 overflow-y-auto px-4 pb-3 font-mono text-[11px] leading-relaxed"
                >
                  {log.map((line, i) => (
                    <div key={i} className="py-px opacity-60">{line}</div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* ═══════ PACKAGES TAB ═══════ */}
        {tab === 'shell' && <ShellPanel os={packageOs} />}

        {tab === 'packages' && (
          <>
            {pkgError && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3">
                <p className="text-xs text-red-300 font-mono break-words">{pkgError}</p>
              </div>
            )}
            {/* Search bar */}
            <div className="flex gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSearch()}
                placeholder={setupStatus?.os === 'ubuntu' ? 'Search Ubuntu packages...' : 'Search Alpine packages...'}
                className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm placeholder:opacity-40 focus:outline-none focus:border-purple-400/50"
              />
              <button onClick={handleSearch} disabled={!searchQuery.trim() || rootfsBusy} className="bg-purple-600 hover:bg-purple-500 disabled:opacity-40 rounded-lg px-3 py-2">
                <Search size={16} />
              </button>
            </div>

            {/* Package sections (Kai-style collapsible groups) */}
            {PACKAGE_SECTIONS.map((section, sIdx) => {
              const SectionIcon = section.icon;
              const isExpanded = expandedSections.has(sIdx);
              const installedCount = section.packages.filter(p =>
                typeof p === 'string' ? isPkgInstalled(p) : isPkgInstalled(p.name)
              ).length;

              return (
                <div key={sIdx} className="bg-white/5 rounded-xl overflow-hidden">
                  <button
                    onClick={() => toggleSection(sIdx)}
                    className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <SectionIcon size={16} className="text-purple-400" />
                      <span className="text-sm font-medium">{section.title}</span>
                      <span className="text-xs opacity-40">
                        {installedCount}/{section.packages.length}
                      </span>
                    </div>
                    {isExpanded ? <ChevronDown size={14} className="opacity-40" /> : <ChevronRight size={14} className="opacity-40" />}
                  </button>

                  {isExpanded && (
                    <div className="border-t border-white/5 px-3 py-2 space-y-1">
                      {section.packages.map(pkg => {
                        const name = typeof pkg === 'string' ? pkg : pkg.name;
                        const label = typeof pkg === 'string' ? pkg : pkg.label;
                        const desc = typeof pkg === 'string' ? '' : pkg.desc;
                        const installed = isPkgInstalled(name);

                        return (
                          <div key={name} className="flex items-center justify-between px-2 py-2 rounded-lg hover:bg-white/5">
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-medium">{label}</div>
                              {desc && <div className="text-[10px] opacity-40">{desc}</div>}
                            </div>
                            {installed ? (
                              <button
                                onClick={() => handleRemove(name)}
                                disabled={rootfsBusy}
                                className="ml-2 p-1 rounded bg-red-500/10 text-red-400 hover:bg-red-500/20 disabled:opacity-40"
                                title="Remove"
                              >
                                <Trash2 size={12} />
                              </button>
                            ) : (
                              <button
                                onClick={() => handleInstall(name)}
                                disabled={pkgInstalling === name || rootfsBusy}
                                className="ml-2 p-1 rounded bg-purple-500/10 text-purple-400 hover:bg-purple-500/20 disabled:opacity-40"
                                title="Install"
                              >
                                {pkgInstalling === name ? (
                                  <Loader2 size={12} className="animate-spin" />
                                ) : (
                                  <Download size={12} />
                                )}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Search results */}
            {searchResults.length > 0 && (
              <div className="bg-black/30 rounded-xl p-3">
                <h4 className="text-xs font-medium opacity-50 mb-2">Search Results</h4>
                <div className="font-mono text-[11px] max-h-40 overflow-y-auto space-y-px">
                  {searchResults.map((r, i) => (
                    <div key={i} className="py-0.5 opacity-60">{r}</div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* ═══════ WORKSPACE TAB ═══════ */}
        {tab === 'workspace' && (
          <>
            {!setupStatus?.installed && (
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 text-xs text-amber-200/80">
                The terminal environment isn't set up yet — install it from the
                System tab, then folder counts and file browsing will show real data.
              </div>
            )}
            <div className="text-xs opacity-50 mb-2">
              Your terminal workspace. GIA creates organized folders for different types of work.
            </div>

            {/* Folder grid */}
            <div className="grid grid-cols-2 gap-2">
              {WORKSPACE_FOLDERS.map(folder => {
                const info = workspaceInfo[folder.path];
                return (
                  <button
                    key={folder.path}
                    onClick={() => { void browseDir(folder.path); }}
                    disabled={!setupStatus?.installed || !info?.exists}
                    className="bg-white/5 rounded-xl p-3 flex items-center gap-2.5 text-left hover:bg-white/10 disabled:opacity-60 disabled:hover:bg-white/5"
                  >
                    <FolderOpen size={18} className={info?.exists ? 'text-yellow-400/70 shrink-0' : 'text-white/20 shrink-0'} />
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">~/{folder.path}</div>
                      <div className="text-[10px] opacity-40">
                        {workspaceInfoLoading && !info
                          ? 'Checking...'
                          : info === undefined
                          ? folder.desc
                          : info.exists
                          ? `${info.count} item${info.count === 1 ? '' : 's'}`
                          : 'Not created yet'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Directory browser — read-only view of /workspace */}
            {dirPath && setupStatus?.installed && (
              <div className="bg-white/5 rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 min-w-0 font-mono text-[11px] opacity-60">
                    <button className="hover:opacity-100 shrink-0" onClick={() => { void browseDir(''); }}>~</button>
                    {dirPath.split('/').filter(Boolean).map((part, i, arr) => (
                      <span key={i} className="flex items-center gap-1 min-w-0">
                        <ChevronRight size={10} className="shrink-0 opacity-40" />
                        <button
                          className="truncate hover:opacity-100"
                          onClick={() => { void browseDir(arr.slice(0, i + 1).join('/')); }}
                        >{part}</button>
                      </span>
                    ))}
                  </div>
                  <button onClick={() => { void browseDir(dirPath); }} title="Refresh" className="p-1 rounded opacity-40 hover:opacity-80 shrink-0">
                    <RefreshCw size={12} className={dirLoading ? 'animate-spin' : ''} />
                  </button>
                </div>
                {dirError ? (
                  <div className="text-[11px] text-amber-300/70">{dirError}</div>
                ) : dirLoading ? (
                  <div className="text-[11px] opacity-40 flex items-center gap-1.5"><Loader2 size={12} className="animate-spin" /> Reading…</div>
                ) : dirEntries.length === 0 ? (
                  <div className="text-[11px] opacity-40">Empty folder</div>
                ) : (
                  <div className="max-h-52 overflow-y-auto space-y-px">
                    {dirEntries.map(entry => {
                      const childPath = dirPath ? `${dirPath}/${entry.name}` : entry.name;
                      return entry.kind === 'dir' ? (
                        <button
                          key={childPath}
                          onClick={() => { void browseDir(childPath); }}
                          className="w-full flex items-center gap-2 px-2 py-1 rounded text-[11px] text-left hover:bg-white/5"
                        >
                          <FolderOpen size={12} className="text-yellow-400/70 shrink-0" />
                          <span className="truncate">{entry.name}</span>
                          <ChevronRight size={10} className="ml-auto opacity-30 shrink-0" />
                        </button>
                      ) : (
                        <div key={childPath} className="flex items-center gap-2 px-2 py-1 text-[11px]">
                          <Box size={12} className="opacity-40 shrink-0" />
                          <span className="truncate opacity-70">{entry.name}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
                <div className="text-[10px] opacity-30">Read-only. Open the Shell tab to change files.</div>
              </div>
            )}

            {/* Quick info — use the path the native plugin actually resolved.
                The old hardcoded `.../terminal/rootfs` was the pre-namespacing
                shared path; since Alpine/Ubuntu live in rootfs-alpine and
                rootfs-ubuntu it pointed users at a directory that no longer
                exists (or, worse, at the other distro's install). */}
            <div className="bg-white/5 rounded-xl p-4 space-y-2">
              <h4 className="text-xs font-semibold opacity-70">Paths</h4>
              <div className="font-mono text-[11px] space-y-1 opacity-50 break-all">
                <div>Rootfs:   {setupStatus?.rootfsPath || '~/terminal/rootfs-' + packageOs}</div>
                <div>Workspace: {(setupStatus?.rootfsPath || '~/terminal/rootfs-' + packageOs) + '/workspace'}</div>
                <div>Home:     /root (inside sandbox)</div>
              </div>
            </div>

            <button
              onClick={() => { refreshInstalled(); refreshWorkspaceInfo(); }}
              className="w-full text-center text-xs opacity-40 hover:opacity-70 py-2"
            >
              <RefreshCw size={12} className={`inline mr-1 ${workspaceInfoLoading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </>
        )}

        {/* ═══════ MCP TAB ═══════ */}
        {tab === 'mcp' && (
          <>
            <div className="text-xs opacity-50">
              Model Context Protocol servers — extend GIA with external tool integrations.
              Connect or disconnect here; full editing lives in Settings → MCP Servers.
            </div>
            {mcpServers.length === 0 ? (
              <div className="text-xs opacity-40 py-2">No MCP servers configured yet.</div>
            ) : (
              <div className="space-y-2">
                {mcpServers.map(server => {
                  const conn: MCPConnectionState | undefined = mcpConnections[server.id];
                  const status = conn?.status ?? 'disconnected';
                  const busy = mcpBusy === server.id || status === 'connecting';
                  const dot = status === 'connected' ? 'bg-emerald-400'
                    : status === 'error' ? 'bg-red-400'
                    : status === 'connecting' ? 'bg-amber-400 animate-pulse'
                    : 'bg-white/20';
                  return (
                    <div key={server.id} className="bg-white/5 rounded-xl p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold flex items-center gap-1.5">
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dot}`} />
                          <span className="truncate">{server.name}</span>
                        </div>
                        <div className="text-[10px] opacity-40 truncate">
                          {status}{status === 'connected' && conn ? ` · ${conn.toolCount} tools` : ''}
                          {status === 'error' && conn?.error ? ` · ${conn.error}` : ''}
                        </div>
                      </div>
                      <button
                        onClick={() => { void toggleMCP(server.id); }}
                        disabled={busy}
                        className="ml-1 text-[10px] bg-purple-500/10 text-purple-400 px-2 py-1 rounded hover:bg-purple-500/20 disabled:opacity-40 whitespace-nowrap"
                      >
                        {busy ? '…' : status === 'connected' ? 'Disconnect' : 'Connect'}
                      </button>
                      <button
                        onClick={() => removeMCPServer(server.id)}
                        title="Remove server"
                        className="p-1 rounded bg-red-500/10 text-red-400 hover:bg-red-500/20"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
            <h4 className="text-xs font-medium opacity-50 pt-2">Suggested servers</h4>
            <div className="space-y-2">
              {MCP_SUGGESTIONS.filter(s => !mcpServers.some(sv => sv.name === s.label)).map(mcp => (
                <div key={mcp.name} className="bg-white/5 rounded-xl p-3 flex items-center justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold">{mcp.label}</div>
                    <div className="text-[10px] opacity-40">{mcp.desc}</div>
                  </div>
                  <a
                    href={mcp.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-2 text-[10px] bg-white/5 text-white/60 px-2 py-1 rounded hover:bg-white/10 whitespace-nowrap"
                  >
                    Source
                  </a>
                  <button
                    onClick={() => installSuggestedMCP(mcp)}
                    className="ml-1 text-[10px] bg-purple-500/10 text-purple-400 px-2 py-1 rounded hover:bg-purple-500/20 whitespace-nowrap"
                  >
                    Add
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
