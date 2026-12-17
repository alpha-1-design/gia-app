import { APP_VERSION } from '../config/version';
import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Wrench, CheckCircle2, Sparkles, ShieldCheck, Terminal } from 'lucide-react';

interface ChangelogProps {
  open: boolean;
  onClose: () => void;
}

const VERSION = APP_VERSION;

const sections = [
  {
    key: 'added',
    title: 'Added',
    icon: Sparkles,
    color: '#a78bfa',
    items: [
      'Composio connectors: one API key gives GIA access to hundreds of apps, with sign-in handled by Composio. Settings → Connections shows whether the key is verified, saved or rejected.',
      'Build can create a GitHub repository and push a project’s files to it.',
      'GIA can read and write your device calendar. Android asks for calendar permission the first time a tool needs it.',
      'A quieter first run: thinking dots gather into the GIA wordmark, then the provider choices appear in plain boxed cards. No orb, no spirit artwork, no wall of colour.',
      'Root Terminal now has a Shell tab: run commands in the on-device Alpine Linux environment with live output, a Stop button, command history, and a remembered working directory. Full-screen programs such as nano and vim are not supported yet.',
      'Settings → Voice now shows the “Hey Jarvis” openWakeWord status up front (On, Off, or Unavailable with the reason). The misleading editable “hey gia” phrase was removed.',
      'Added an experimental Android on-device wake-word engine with the “Hey Jarvis” phrase. The browser build does not provide native wake-word listening.',
      'Added voice notes, a live Jarvis Orb status surface, and an Integration Orbit hub for connected services.',
      'Added Build Studio with a visual style carousel and starter prompts, plus weather and calendar cards for supported assistant output.',
      'Added a shared in-app browser experiment for reading pages and opening Build previews. Browser navigation and external-site access remain experimental and may be limited by Android or website restrictions.',
      'Build Mode can discover GitHub repositories, clone a selected repository into the project workspace, and use an optional GitHub token for private repositories.',
      'Added clearer project-workspace file tools so GIA can create, list, read, and update files in the active repository instead of saving source code to the app Documents folder.',
      'Added collaborative multi-provider work activity and improved Analyst, Exam, and Planner output handling.',
      'Build Mode now creates nested project folders when writing files, and its instructions distinguish project workspace files from user-facing downloads.',
      'Smart home control now works on a phone. Discovery and device commands were pointed at the desktop companion server, which does not exist on Android, so they always failed — they now run through the same on-device terminal as the rest of your tools.',
      'A streaming stall guard. If a provider stopped sending data part-way through an answer, nothing timed out and the reply just froze. GIA now watches for silence (30s between chunks, 60s for the very first byte, so a slow start or a long reasoning block is never mistaken for a hang) and tells you what happened instead of hanging.',
      'On-Device Mode — one toggle (composer Tools sheet or Settings → System → Reliability) that runs GIA fully offline: every response from the local model, network tools blocked, cloud transcription refused. Nothing leaves your phone.',
      'Real permission system — GIA asks for camera, location, contacts, SMS, and friends exactly when a task needs them, explains why, and continues once you decide. Review or flip any permission anytime in Settings → Permissions.',
      'GIA can check her own website. The new check_website tool loads the live site, lists its sections, and compares the version it shows against this build and the latest GitHub release — visible in the work log as “Checking GIA website”, not something that happens silently.',
      'GIA now knows her own app — ask “where do I change X?” and she answers with the exact screen and control (new app_map tool), and she points you to the built-in report form when something is broken.',
      '“Use Local AI (Free)” now detects your phone first and recommends the model that actually fits your RAM, with download size and reasoning shown before it downloads.',
      'One-tap “Get API key” links for every provider in the connect panel — no more hunting for the right dashboard.',
      'Device-aware local model recommendation, Nexus sub-agents that actually fire, and a real approval flow are in — details below.',
      'Shared credential vault for API keys, tokens, and service secrets, with Android Keystore protection and secure chat prompts.',
      'Termux integration with availability checks, explicit command execution, working-directory support, and refusal when Termux is unavailable.',
      'Chat skill creation through the new skill_create tool, plus expanded follow-up suggestions and clarification guidance.',
      'Detailed Alpine and Ubuntu sandbox provisioning with package-manager detection, Debian package mappings, and progress reporting.',
      'Trimmed the built-in provider list to 22 curated cloud and local providers; add custom OpenAI-, Anthropic-, or Gemini-compatible endpoints separately.',
      'Added an About-page phone design preview showing the orb, fast actions, permission-first controls, secure connections, sandbox, and Termux capabilities.',
      'Added an in-app feedback and complaint form that opens a reviewed email to alphariansamuel@gmail.com, plus a GitHub issue shortcut.',
      'Termux commands now return stdout, stderr, exit code, and a job ID to GIA so she can inspect what actually happened before reporting completion.',
    ],
  },
  {
    key: 'fixed',
    title: 'Fixed',
    icon: Wrench,
    color: '#f59e0b',
    items: [
      'Autonomy goals planned by a model were silently never executed. They run now, covered by a new end-to-end test of planning, tool use, reflection and completion.',
      'Picking a model on Ollama or LM Studio now turns the provider on and loads the server’s real model list, so stale model names that returned 404 are gone. Replies from local servers are labelled as on-device.',
      'Switching between Alpine and Ubuntu keeps each distro’s data. The terminal service now ends finished sessions and shuts down after five idle minutes, and Settings shows the real install path.',
      'Camera, location and notification shortcuts in GIA Capabilities now open Permissions, and an unreachable Clear All Chats dialog was removed.',
      'Analyst can no longer hang forever. A stalled provider now aborts after 75 seconds, cancellation stops the retry loop, and the module shows a visible thinking state instead of an endless spinner.',
      'Your own messages now sit right next to your avatar. The bubble was left-aligned in a full-width column while the avatar was pinned to the right edge, so short messages ended up far from it.',
      'Wake word is more dependable in the background: a “Heard Hey Jarvis” alert now actually pops up when Android blocks GIA from opening itself, and listening restarts automatically when you return to the app if the system stopped it while you were away.',
      'On-device Whisper now shows real download progress, the reason a download failed, and a Retry button. “Delete model” removes the downloaded files (Unload only freed memory before).',
      'Terminal package install and update no longer report failure when Alpine only complains about directory permissions inside the sandbox; GIA checks what was actually installed or still out of date.',
      'Full Install actually finishes. It ran one `apk add` per package with `--no-cache`, so each of the 21 packages re-fetched the whole index; when a big one (build-base) took long enough to hit the native timeout, the process was killed mid-transaction and left the package manager\'s lock behind — every package after that failed, with no explanation. Installs now run as one batch, clear a stale lock first, retry failures individually, and show the real error instead of a bare list of names.',
      'The Packages tab always showed 0 installed, even right after a successful Full Install, because it compared package names against a prefix that never matched how Alpine lists them. It now reads the list correctly.',
      'Assistant replies were boxed into a narrow 85%-width card with the avatar taking a column beside it, unlike the full-width expanded view. Replies are now full width, with the avatar moved into the header line.',
      'Terminal “Full Install” no longer dies on a broken zlib. Relative symlinks (like libz.so.1 → libz.so.1.3.1) were resolved against the top of the filesystem instead of their own folder, so the real library was never found and GIA wrote an empty placeholder instead — which Android rejects with “Exec format error”, taking apk and every package install down with it. Symlinks now resolve the way the OS resolves them.',
      'Terminal “Full Install” works. The proot binary was linked against libtalloc.so.2 but the bundled allocator shipped as libtalloc.so, and Android matches dependency names exactly — so every proot launch died before it started. One root cause, and it is why python3, nodejs, git and every other package failed at once.',
      'Mind maps are actually visible. GIA could generate a perfect map and the card would hide it: the root node was drawn at the left edge and clipped, zoom was applied twice, the drag cursor was connected to no handler, and “collapse” still left an empty box. Maps now fit your screen, scroll in both directions, drag to pan, and collapse to a single line.',
      'One slow tool can no longer freeze the whole conversation. Tool calls had no timeout, so a single unresponsive tool wedged the entire reasoning loop — every tool now has a ceiling and GIA tells the model which tool gave up.',
      'Responses no longer appear frozen mid-stream on long chats — only the message being written re-renders now, not the whole conversation.',
      'Tool approval prompts appear the moment a tool needs your OK, not after the whole turn finishes.',
      'Nexus sub-agents now actually run: they were invisible to native tool-calling models (missing schema) and defaulted to a provider you may not have keys for. They now use your active provider and fail over like chat does.',
      'Providers without a logo no longer show an empty box — a distinct two-letter mark in the provider colour instead.',
      'Sandbox package index, install, repair, and reset failures now surface as failures instead of false success.',
      'Remote filesystem paths are canonicalized inside the workspace and clone inputs are validated against shell injection and traversal.',
      'Removed silent remote host fallback: a missing rootfs now blocks execution instead of running commands on the host.',
      'Native terminal startup and Android boot behavior are gated so GIA does not start expensive background services before setup is enabled.',
    ],
  },
  {
    key: 'security',
    title: 'Security & privacy',
    icon: ShieldCheck,
    color: '#34d399',
    items: [
      'Android cloud backup is now off, so API keys and chats are no longer copied into device backups. To move to a new phone, use Export in the Knowledge panel or the export command in Engine Room.',
      'Requests that carry credentials are no longer sent through public CORS proxies. A proxy you configure yourself is still used.',
      'MCP runtime tokens are removed from persisted server definitions and loaded through the shared credential vault.',
      'Added Android Keystore-backed AES-GCM storage with migration support for existing credential records.',
      'SSH host verification now uses accept-new behavior instead of silently disabling host-key checks.',
      'Sensitive actions remain approval-gated, with clearer capability and permission guidance in GIA’s system instructions.',
      'Bumped the ip-address dependency (10.4.0 → 10.7.2) to pick up an upstream fix flagged by GitHub’s dependency scanning.',
    ],
  },
  {
    key: 'changed',
    title: 'Changed',
    icon: Terminal,
    color: '#22d3ee',
    items: [
      'The wake word listener now checks audio less often, and the screen orb, Telegram polling, clipboard monitor and live clock pause or slow down when the screen is off or the app is hidden, to save battery.',
      'The version GIA shows and reports now comes from one place, so it cannot drift from the installed version.',
      'Wake word is described honestly: the Android build really listens on-device with openWakeWord, but the only bundled model is “Hey Jarvis”. There is no “Hey GIA” classifier yet, and the UI no longer pretends there is.',
      'Removed the floating orb, console, protocol, reasoning-chain, segmented-reasoning and work-log panels. Live work and the finished result now stay in the single job timeline.',
      'Version references across the app, Android package, documentation, user-agent strings and landing page are now 2.4.0.19 (versionCode 26).',
      'Sandbox tools now use the shared native/remote service instead of a desktop-only localhost path.',
      'File generation and document browsing self-provision their helper scripts inside the configured workspace.',
      'Gateway daemon configuration reloads preserve the last valid config, reconcile pollers, and no longer log Telegram token prefixes.',
      'Landing page and documentation now describe the phone app, Linux desktop companion, sandbox boundaries, credential handling, and release workflow.',
      'Version references across the app, Android package, documentation, user agent strings, and landing page are now 2.4.0.17.',
      'Build tooling moved to Node.js 24 and current GitHub Actions releases (the previous ones were deprecated), and CI runners are pinned to Ubuntu 24.04 ahead of the ubuntu-latest change to Ubuntu 26.',
    ],
  },
];

const ChangelogModal: React.FC<ChangelogProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)' }}
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 10 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 10 }}
            className="rounded-2xl w-full max-w-md overflow-hidden shadow-2xl"
            style={{ background: 'var(--gia-surface)', border: '1px solid var(--gia-border)' }}
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid var(--gia-border)' }}>
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'rgba(139,92,246,0.15)', border: '1px solid rgba(139,92,246,0.3)' }}>
                  <CheckCircle2 size={16} style={{ color: '#a78bfa' }} />
                </div>
                <div>
                  <p className="text-sm font-semibold" style={{ color: 'var(--gia-text)' }}>
                    {"What's New in v"}{VERSION}
                  </p>
                  <p className="text-[10px]" style={{ color: 'var(--gia-muted-2)' }}>
                    GIA app · release notes
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                aria-label="Close changelog"
                className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors hover:bg-white/[0.06]"
                style={{ color: 'var(--gia-muted)' }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Scrollable body */}
            <div className="px-5 py-4 overflow-y-auto" style={{ maxHeight: '60vh' }}>
              {sections.map(section => (
                <div key={section.key} className="mb-5 last:mb-0">
                  <div className="flex items-center gap-2 mb-2.5">
                    <section.icon size={13} style={{ color: section.color }} />
                    <p className="text-xs font-semibold" style={{ color: section.color }}>
                      {section.title}
                    </p>
                    <div className="flex-1 h-px" style={{ background: 'var(--gia-border)' }} />
                  </div>
                  <ul className="space-y-2">
                    {section.items.map((item, i) => (
                      <li key={i} className="flex items-start gap-2 text-[11px] leading-relaxed" style={{ color: 'var(--gia-muted)' }}>
                        <span className="mt-1.5 shrink-0" style={{ width: 4, height: 4, borderRadius: 999, background: section.color, opacity: 0.7 }} />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="flex justify-end px-5 py-3.5" style={{ borderTop: '1px solid var(--gia-border)' }}>
              <button
                onClick={onClose}
                className="text-xs px-5 py-2 rounded-xl transition-all font-medium"
                style={{
                  background: 'rgba(168,85,247,0.12)',
                  border: '1px solid rgba(168,85,247,0.3)',
                  color: '#a855f7',
                }}
              >
                Got it
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ChangelogModal;