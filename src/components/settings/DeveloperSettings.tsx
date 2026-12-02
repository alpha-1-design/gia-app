import React, { useState, useEffect, useCallback } from 'react';
import { Terminal, Bug, Wifi, Trash2, RefreshCw, Database, Eye, ShieldAlert, ScrollText, Cpu, Binary, HardDrive, Flag, Globe } from 'lucide-react';
import { Switch } from '../ui/Switch';
import { corsProxy } from '../../services/CorsProxy';
import { useGiaStore } from '../../store/useGiaStore';
import { featureFlags } from '../../services/GIACoreServices';
import { logger } from '../../utils/logger';
import { crashDiagnostics, type CrashCapture } from '../../utils/crashDiagnostics';

// Human-friendly labels for the internal feature-flag system. Toggling a flag
// enables/disables that background service — persisted across restarts.
const FEATURE_FLAG_LABELS: Record<string, { label: string; description: string }> = {
  knowledgeGraph:      { label: 'Neura Knowledge Graph', description: 'Extract & interlink entities, concepts, and connections from conversations.' },
  autoMemory:          { label: 'Auto Memory', description: 'Automatically store important facts, preferences, and habits from chats.' },
  automationEngine:    { label: 'Automation Engine', description: 'Runs event-driven automations and scheduled rules.' },
  giaTwin:             { label: 'GIA Twin', description: 'Builds a behavioral model of you from your interactions.' },
  moodDetection:       { label: 'Mood Detection', description: 'Tracks emotional tone of messages for context-aware responses.' },
  screenAgent:         { label: 'Screen Agent', description: 'Reads and analyzes on-screen content.' },
  cloudSync:           { label: 'Cloud Sync', description: 'Syncs your brain across devices via configured sync.' },
  crossDeviceMesh:     { label: 'Cross-Device Mesh', description: 'Local-network peer discovery between your devices.' },
  skillsSDK:           { label: 'Skills SDK', description: 'Enables installable skill packages and lifecycle hooks.' },
  notificationListener: { label: 'Notification Listener', description: 'Captures notifications from other apps for triage.' },
  offlineSTT:          { label: 'Offline Speech-to-Text', description: 'On-device voice transcription without the cloud.' },
};

export const DeveloperSettings: React.FC = () => {
  const addNotification = useGiaStore(s => s.addNotification);
  const smartFallback = useGiaStore(s => s.smartFallback);
  const setSmartFallback = useGiaStore(s => s.setSmartFallback);
  const outputValidation = useGiaStore(s => s.outputValidation);
  const setOutputValidation = useGiaStore(s => s.setOutputValidation);
  const responseCache = useGiaStore(s => s.responseCache);
  const setResponseCache = useGiaStore(s => s.setResponseCache);

  // ── Token usage toggle (localStorage) ──────────────────────────
  const [showTokenUsage, setShowTokenUsage] = useState(() =>
    localStorage.getItem('gia-show-token-usage') === 'true'
  );

  // ── Log level ──────────────────────────────────────────────────
  const [logLevel, setLogLevel] = useState(() =>
    localStorage.getItem('gia-log-level') || 'warn'
  );

  // ── Network debugging ──────────────────────────────────────────
  const [networkLogs, setNetworkLogs] = useState<{ time: string; url: string; status: number; ms: number }[]>([]);
  const [capturingNetwork, setCapturingNetwork] = useState(false);

  // ── Crash diagnostics (ISSUES.md #1) ───────────────────────────
  const [crashes, setCrashes] = useState<CrashCapture[]>(() => crashDiagnostics.getCaptures());
  const refreshCrashes = useCallback(() => setCrashes(crashDiagnostics.getCaptures()), []);
  const clearCrashes = useCallback(() => {
    crashDiagnostics.clear();
    setCrashes([]);
  }, []);

  // ── Feature flags ──────────────────────────────────────────────
  const [flags, setFlags] = useState<Record<string, boolean>>(() => {
    try { return featureFlags.getAll(); } catch { return {}; }
  });

  // ── Cache stats ────────────────────────────────────────────────
  const [cacheSize, setCacheSize] = useState('?');

  const refreshCacheInfo = useCallback(async () => {
    try {
      if ('caches' in globalThis) {
        const keys = await caches.keys();
        let total = 0;
        for (const key of keys) {
          const cache = await caches.open(key);
          const requests = await cache.keys();
          total += requests.length;
        }
        setCacheSize(`${keys.length} caches, ${total} entries`);
      } else {
        setCacheSize('Cache API unavailable');
      }
    } catch {
      setCacheSize('Error reading cache');
    }
  }, []);

  useEffect(() => { refreshCacheInfo(); }, [refreshCacheInfo]);

  // ── Network capture patcher ────────────────────────────────────
  const toggleNetworkCapture = useCallback(async (on: boolean) => {
    setCapturingNetwork(on);
    if (on) {
      setNetworkLogs([]);
      addNotification('Network capture active — check console for output');
    }
  }, [addNotification]);

  // ── Clear all caches + local model data ────────────────────────
  const handleClearAllCaches = useCallback(async () => {
    try {
      if ('caches' in globalThis) {
        const keys = await caches.keys();
        for (const key of keys) {
          // Don't remove critical app caches if any
          if (!key.startsWith('gia-')) continue;
          await caches.delete(key);
        }
      }
      // Clear localStorage keys used by GIA
      const giaKeys = Object.keys(localStorage).filter(k => k.startsWith('gia-'));
      for (const k of giaKeys) {
        if (k === 'gia-wake-word' || k === 'gia-auto-start-wake-word' || k === 'gia-voice-language') continue;
        localStorage.removeItem(k);
      }
      addNotification('Cleared app caches and local storage');
      refreshCacheInfo();
    } catch (e) {
      addNotification(`Cache clear failed: ${e instanceof Error ? e.message : 'Unknown'}`);
    }
  }, [addNotification, refreshCacheInfo]);

  // ── Persist toggles ────────────────────────────────────────────
  useEffect(() => {
    localStorage.setItem('gia-show-token-usage', String(showTokenUsage));
  }, [showTokenUsage]);
  useEffect(() => {
    localStorage.setItem('gia-log-level', logLevel);
  }, [logLevel]);

  // ── Persist log level to actual console filter ─────────────────
  useEffect(() => {
    (logger as unknown as { setLevel?: (l: string) => void }).setLevel?.(logLevel);
  }, [logLevel]);

  // ── Render ────────────────────────────────────────────────────
  return (
    <div className="gia-card p-4" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Header */}
      <div className="flex items-center gap-2">
        <Terminal size={14} style={{ color: '#f59e0b' }} />
        <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--gia-muted)' }}>
          Advanced Developer Settings
        </span>
      </div>

      <div className="px-3 py-2 rounded-xl text-[11px] leading-relaxed" style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.15)', color: '#fde68a' }}>
        <p className="font-medium mb-1">⚙️ Developer Controls</p>
        <p>Fine-tune GIA internals — caching, validation, fallback behaviour, and debugging tools. Changes take effect immediately.</p>
      </div>

      {/* ── Behaviour Toggles ──────────────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <p className="text-[10px] uppercase tracking-wider font-medium flex items-center gap-1.5" style={{ color: 'var(--gia-muted)' }}>
          <Cpu size={11} /> Behaviour
        </p>

        <Switch
          checked={smartFallback}
          onChange={setSmartFallback}
          icon={<ShieldAlert size={11} />}
          label="Smart Fallback"
          description="When a provider fails, GIA automatically tries the next best available provider based on success history."
          accentColor="#f59e0b"
        />

        <Switch
          checked={outputValidation}
          onChange={setOutputValidation}
          icon={<Eye size={11} />}
          label="Output Validation"
          description="Sanitises provider responses for broken markdown, unbalanced HTML, and encoding issues."
          accentColor="#f59e0b"
        />

        <Switch
          checked={responseCache}
          onChange={setResponseCache}
          icon={<Database size={11} />}
          label="Response Cache"
          description="Caches identical prompts so repeated queries return instantly without a provider call."
          accentColor="#f59e0b"
        />

        <Switch
          checked={showTokenUsage}
          onChange={setShowTokenUsage}
          icon={<Binary size={11} />}
          label="Show Token Usage"
          description="Display token counts after each response in the chat."
          accentColor="#f59e0b"
        />

      </div>

      {/* ── Feature Flags ─────────────────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <p className="text-[10px] uppercase tracking-wider font-medium flex items-center gap-1.5" style={{ color: 'var(--gia-muted)' }}>
          <Flag size={11} /> Feature Flags
        </p>
        {Object.entries(flags).map(([flag, enabled]) => {
          const meta = FEATURE_FLAG_LABELS[flag];
          if (!meta) return null;
          return (
            <Switch
              key={flag}
              checked={enabled}
              onChange={(v) => {
                featureFlags.setEnabled(flag, v);
                setFlags((prev) => ({ ...prev, [flag]: v }));
                addNotification(`${meta.label} ${v ? 'enabled' : 'disabled'}`);
              }}
              icon={<Flag size={11} />}
              label={meta.label}
              description={meta.description}
              accentColor="#8b5cf6"
            />
          );
        })}
        <p className="text-[9px] mt-1" style={{ color: 'var(--gia-muted-2)' }}>
          Power features behind GIA's intelligence layer. Most are on by default; disabling one stops that background service until re-enabled.
        </p>
      </div>

      {/* ── Log Level ──────────────────────────────────────────── */}
      <div>
        <label className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-medium mb-2" style={{ color: 'var(--gia-muted)' }}>
          <ScrollText size={11} />
          Console Log Level
        </label>
        <div className="flex gap-1">
          {[
            { value: 'debug', label: 'Debug', color: '#6b7280' },
            { value: 'log', label: 'Log', color: '#3b82f6' },
            { value: 'warn', label: 'Warn', color: '#f59e0b' },
            { value: 'error', label: 'Error', color: '#ef4444' },
          ].map(l => (
            <button
              key={l.value}
              onClick={() => setLogLevel(l.value)}
              className="flex-1 py-1.5 rounded-lg text-[10px] font-medium transition-all"
              style={{
                background: logLevel === l.value ? `${l.color}20` : 'rgba(255,255,255,0.04)',
                color: logLevel === l.value ? l.color : 'var(--gia-muted)',
                border: `1px solid ${logLevel === l.value ? `${l.color}30` : 'transparent'}`,
              }}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── HuggingFace Access Token ─────────────────────────────── */}
      <div>
        <label className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-medium mb-2" style={{ color: 'var(--gia-muted)' }}>
          <Database size={11} />
          HuggingFace Access Token
        </label>
        <div className="flex gap-2">
          <input
            type="password"
            defaultValue={localStorage.getItem('gia:vision:hfToken') || ''}
            id="hf-token-input"
            placeholder="hf_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
            className="flex-1 px-2.5 py-1.5 rounded-lg text-[11px] font-mono"
            style={{
              background: 'var(--gia-bg-2)',
              color: 'var(--gia-text)',
              border: '1px solid var(--gia-border)',
            }}
          />
          <button
            onClick={() => {
              const input = document.getElementById('hf-token-input') as HTMLInputElement;
              if (input) {
                const val = input.value.trim();
                localStorage.setItem('gia:vision:hfToken', val);
                input.dataset.saved = 'true';
                setTimeout(() => { if (input) input.dataset.saved = ''; }, 2000);
              }
            }}
            className="px-3 py-1.5 rounded-lg text-[10px] font-medium transition-colors whitespace-nowrap"
            style={{
              background: 'rgba(34,197,94,0.1)',
              color: '#22c55e',
              border: '1px solid rgba(34,197,94,0.2)',
            }}
          >
            Save
          </button>
        </div>
        <p className="text-[9px] mt-1" style={{ color: 'var(--gia-muted-2)' }}>
          Required for gated/private HuggingFace models. Get yours at huggingface.co/settings/tokens.
          The token is stored locally and only sent to HuggingFace when loading models.
        </p>
      </div>

      {/* ── Trusted CORS Proxy ─────────────────────────────── */}
      <div>
        <label className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-medium mb-2" style={{ color: 'var(--gia-muted)' }}>
          <Globe size={11} />
          Trusted CORS Proxy
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            defaultValue={corsProxy.getActiveProxy() || ''}
            id="cors-proxy-input"
            placeholder="https://your-proxy.example.com/?url="
            className="flex-1 px-2.5 py-1.5 rounded-lg text-[11px] font-mono"
            style={{
              background: 'var(--gia-bg-2)',
              color: 'var(--gia-text)',
              border: '1px solid var(--gia-border)',
            }}
          />
          <button
            onClick={() => {
              const input = document.getElementById('cors-proxy-input') as HTMLInputElement;
              if (!input) return;
              const val = input.value.trim() || null;
              corsProxy.setProxy(val);
              addNotification(val ? 'CORS proxy saved — used for requests that fail direct' : 'CORS proxy cleared');
            }}
            className="px-3 py-1.5 rounded-lg text-[10px] font-medium transition-colors whitespace-nowrap"
            style={{
              background: 'rgba(34,197,94,0.1)',
              color: '#22c55e',
              border: '1px solid rgba(34,197,94,0.2)',
            }}
          >
            Save
          </button>
        </div>
        <p className="text-[9px] mt-1" style={{ color: 'var(--gia-muted-2)' }}>
          Optional. When a direct provider request fails (CORS/network), GIA retries through this proxy.
          Use infrastructure you control — requests and API keys pass through it. Left empty, GIA never
          sends credentials to any third-party proxy.
        </p>
      </div>

      {/* ── Network Capture ────────────────────────────────────────── */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-medium" style={{ color: 'var(--gia-muted)' }}>
            <Wifi size={11} />
            Network Monitor
          </label>
          <button
            onClick={() => toggleNetworkCapture(!capturingNetwork)}
            className={`px-2 py-0.5 rounded text-[9px] font-medium transition-colors ${
              capturingNetwork ? 'bg-emerald-500/10 text-emerald-400' : 'bg-zinc-800 text-zinc-400'
            }`}
          >
            {capturingNetwork ? 'Capturing...' : 'Start Capture'}
          </button>
        </div>
        {networkLogs.length > 0 && (
          <div className="max-h-28 overflow-y-auto rounded-lg p-2 text-[9px] font-mono" style={{ background: 'var(--gia-bg-2)' }}>
            {networkLogs.map((log, i) => (
              <div key={i} className="flex items-center gap-2 py-0.5">
                <span style={{ color: log.status < 400 ? '#34d399' : '#f87171' }}>
                  {log.status}
                </span>
                <span className="truncate" style={{ color: 'var(--gia-muted-2)' }}>
                  {log.url.slice(0, 60)}
                </span>
                <span className="shrink-0" style={{ color: 'var(--gia-muted-2)' }}>
                  {log.ms}ms
                </span>
              </div>
            ))}
          </div>
        )}
        <p className="text-[9px] mt-1" style={{ color: 'var(--gia-muted-2)' }}>
          Monitor network requests made by GIA. Check the browser DevTools Network tab for full details.
        </p>
      </div>

      {/* ── Crash Diagnostics ──────────────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[10px] font-medium" style={{ color: 'var(--gia-muted)' }}>
            <ShieldAlert size={11} />
            Crash Diagnostics
          </span>
          <div className="flex items-center gap-2">
            <button onClick={refreshCrashes} className="text-[9px] px-2 py-0.5 rounded" style={{ background: 'var(--gia-bg-2)', color: 'var(--gia-muted)' }}>
              Refresh
            </button>
            {crashes.length > 0 && (
              <button onClick={clearCrashes} className="text-[9px] px-2 py-0.5 rounded" style={{ background: 'rgba(239,68,68,0.08)', color: '#f87171' }}>
                Clear
              </button>
            )}
          </div>
        </div>
        {crashes.length === 0 ? (
          <p className="text-[9px]" style={{ color: 'var(--gia-muted-2)' }}>
            No crashes captured on this session.
          </p>
        ) : (
          <div className="max-h-40 overflow-y-auto space-y-1">
            {crashes.map(c => (
              <div key={c.id} className="rounded-lg p-2 text-[9px]" style={{ background: 'var(--gia-bg-2)' }}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium" style={{ color: c.kind === 'error-185' ? '#f87171' : '#fbbf24' }}>{c.kind}</span>
                  <span style={{ color: 'var(--gia-muted-2)' }}>{new Date(c.at).toLocaleTimeString()}</span>
                </div>
                <div className="mt-0.5 truncate font-mono" style={{ color: 'var(--gia-muted)' }}>{c.message}</div>
                {c.trigger && <div style={{ color: 'var(--gia-muted-2)' }}>Trigger: {c.trigger}</div>}
                {c.element && <div style={{ color: 'var(--gia-muted-2)' }}>Focused: {c.element}</div>}
                {c.componentStack && (
                  <pre className="mt-1 whitespace-pre-wrap break-words" style={{ color: 'var(--gia-muted-2)' }}>{c.componentStack}</pre>
                )}
                <button
                  onClick={() => { try { navigator.clipboard?.writeText(JSON.stringify(c, null, 2)); addNotification('Crash detail copied'); } catch { /* clipboard unavailable */ } }}
                  className="mt-1 text-[9px]"
                  style={{ color: 'var(--gia-muted)' }}
                >
                  Copy detail
                </button>
              </div>
            ))}
          </div>
        )}
        <p className="text-[9px] mt-1" style={{ color: 'var(--gia-muted-2)' }}>
          Local only — captured in-memory and in sessionStorage. Used to diagnose the React #185 render loop.
        </p>
      </div>

      {/* ── Cache Info ─────────────────────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[10px] font-medium" style={{ color: 'var(--gia-muted)' }}>
            <HardDrive size={11} />
            Browser Cache
          </span>
          <span className="text-[10px]" style={{ color: 'var(--gia-muted-2)' }}>
            {cacheSize}
          </span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleClearAllCaches}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded text-[10px] font-medium transition-colors"
            style={{ background: 'rgba(239,68,68,0.08)', color: '#f87171', border: '1px solid rgba(239,68,68,0.2)' }}
          >
            <Trash2 size={10} /> Clear Caches
          </button>
          <button
            onClick={refreshCacheInfo}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded text-[10px] font-medium transition-colors"
            style={{ background: 'rgba(255,255,255,0.04)', color: 'var(--gia-muted)', border: '1px solid var(--gia-border)' }}
          >
            <RefreshCw size={10} /> Refresh
          </button>
        </div>
      </div>

      {/* ── Debug Info ─────────────────────────────────────────── */}
      <details>
        <summary className="flex items-center gap-1.5 text-[10px] font-medium cursor-pointer" style={{ color: 'var(--gia-muted)' }}>
          <Bug size={11} />
          Debug Info
        </summary>
        <pre
          className="mt-2 p-2 rounded-lg text-[9px] leading-relaxed overflow-x-auto"
          style={{ background: 'var(--gia-bg-2)', color: 'var(--gia-muted-2)' }}
        >
{`User Agent:  ${navigator.userAgent}
Platform:    ${navigator.platform}
Language:    ${navigator.language}
Online:      ${navigator.onLine}
Screen:      ${screen.width}x${screen.height}
Local Keys:  ${Object.keys(localStorage).filter(k => k.startsWith('gia-')).length}
Caches:      ${cacheSize}`}
        </pre>
      </details>
    </div>
  );
};
