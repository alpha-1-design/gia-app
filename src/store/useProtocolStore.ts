import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { idbStorage } from './idb-storage';
import { ProtocolProposal, ProtocolAction, ProtocolType } from '../types/protocol';

interface PendingConfirm {
  protocolId: string;
  resolve: (action: ProtocolAction) => void;
  timeout?: ReturnType<typeof setTimeout>;
}

const DEFAULT_AUTO_CONFIRM: ProtocolType[] = ['web_search', 'web_fetch', 'environment_info', 'show_map', 'file_read', 'clarification'];

interface ProtocolStore {
  protocols: ProtocolProposal[];
  consoleProtocols: ProtocolProposal[];
  pendingConfirm: PendingConfirm | null;
  pendingQueue: PendingConfirm[];
  autoConfirmTypes: ProtocolType[];
  fullAutonomy: boolean;

  propose: (p: ProtocolProposal) => void;
  confirm: (protocolId: string) => void;
  reject: (protocolId: string) => void;
  modify: (protocolId: string, args: Record<string, unknown>) => void;
  setExecuting: (protocolId: string) => void;
  setProgress: (protocolId: string, progress: number, label: string) => void;
  setCompleted: (protocolId: string, result: string, sources?: { title: string; url: string }[]) => void;
  setFailed: (protocolId: string, error: string) => void;
  clearProtocols: () => void;
  clearConsoleProtocols: () => void;

  setAutoConfirm: (type: ProtocolType, enabled: boolean) => void;
  setFullAutonomy: (enabled: boolean) => void;
  isAutoConfirmed: (type: ProtocolType) => boolean;

  waitForConfirmation: (protocolId: string, timeoutMs?: number) => Promise<ProtocolAction>;
  resolvePending: (action: ProtocolAction) => void;
}

export const useProtocolStore = create<ProtocolStore>()(
  persist(
    (set, get) => ({
      protocols: [],
      consoleProtocols: [],
      pendingConfirm: null,
      pendingQueue: [],
      autoConfirmTypes: [...DEFAULT_AUTO_CONFIRM],
      fullAutonomy: false,

      propose: (p) => {
        set((s) => ({
          protocols: [...s.protocols, p],
          consoleProtocols: [...s.consoleProtocols, p],
        }));
      },

      confirm: (protocolId) => {
        set((s) => ({
          protocols: s.protocols.map((p) =>
            p.id === protocolId ? { ...p, state: 'confirmed' as const, confirmedAt: Date.now() } : p
          ),
          consoleProtocols: s.consoleProtocols.map((p) =>
            p.id === protocolId ? { ...p, state: 'confirmed' as const, confirmedAt: Date.now() } : p
          ),
        }));
        get().resolvePending({ type: 'confirm', protocolId, timestamp: Date.now() });
      },

      reject: (protocolId) => {
        set((s) => ({
          protocols: s.protocols.map((p) =>
            p.id === protocolId ? { ...p, state: 'rejected' as const } : p
          ),
          consoleProtocols: s.consoleProtocols.map((p) =>
            p.id === protocolId ? { ...p, state: 'rejected' as const } : p
          ),
        }));
        get().resolvePending({ type: 'reject', protocolId, timestamp: Date.now() });
      },

      modify: (protocolId, args) => {
        set((s) => ({
          protocols: s.protocols.map((p) =>
            p.id === protocolId ? { ...p, state: 'modified' as const, args } : p
          ),
          consoleProtocols: s.consoleProtocols.map((p) =>
            p.id === protocolId ? { ...p, state: 'modified' as const, args } : p
          ),
        }));
        get().resolvePending({ type: 'modify', protocolId, modifiedArgs: args, timestamp: Date.now() });
      },

      setExecuting: (protocolId) => {
        set((s) => ({
          protocols: s.protocols.map((p) =>
            p.id === protocolId ? { ...p, state: 'executing' as const, executedAt: Date.now() } : p
          ),
          consoleProtocols: s.consoleProtocols.map((p) =>
            p.id === protocolId ? { ...p, state: 'executing' as const, executedAt: Date.now() } : p
          ),
        }));
      },

      setProgress: (protocolId, progress, label) => {
        const clamped = Math.max(0, Math.min(1, progress));
        set((s) => {
          // Tools report progress far more often than it visibly changes. Skip
          // the whole store write when nothing moved: `map` would produce a new
          // array, which made every message row recompute its protocol list and
          // re-render on every tick.
          const unchanged = (p: ProtocolProposal) =>
            p.id !== protocolId || (p.progress === clamped && p.progressLabel === label);
          if (s.protocols.every(unchanged) && s.consoleProtocols.every(unchanged)) return s;

          return {
            protocols: s.protocols.map((p) =>
              p.id === protocolId ? { ...p, progress: clamped, progressLabel: label } : p
            ),
            consoleProtocols: s.consoleProtocols.map((p) =>
              p.id === protocolId ? { ...p, progress: clamped, progressLabel: label } : p
            ),
          };
        });
      },

      setCompleted: (protocolId, result, sources) => {
        set((s) => ({
          protocols: s.protocols.map((p) =>
            p.id === protocolId ? { ...p, state: 'completed' as const, result, sources, completedAt: Date.now() } : p
          ),
          consoleProtocols: s.consoleProtocols.map((p) =>
            p.id === protocolId ? { ...p, state: 'completed' as const, result, sources, completedAt: Date.now() } : p
          ),
        }));
      },

      setFailed: (protocolId, error) => {
        set((s) => ({
          protocols: s.protocols.map((p) =>
            p.id === protocolId ? { ...p, state: 'failed' as const, error, completedAt: Date.now() } : p
          ),
          consoleProtocols: s.consoleProtocols.map((p) =>
            p.id === protocolId ? { ...p, state: 'failed' as const, error, completedAt: Date.now() } : p
          ),
        }));
      },

      clearProtocols: () => set({ protocols: [] }),
      clearConsoleProtocols: () => set({ consoleProtocols: [] }),

      setAutoConfirm: (type, enabled) => {
        set((s) => {
          const current = s.autoConfirmTypes;
          const updated = enabled
            ? current.includes(type) ? current : [...current, type]
            : current.filter((t) => t !== type);
          return { autoConfirmTypes: updated };
        });
      },

      setFullAutonomy: (enabled) => {
        set({ fullAutonomy: enabled });
      },

      isAutoConfirmed: (type) => {
        const s = get();
        return s.fullAutonomy || s.autoConfirmTypes.includes(type);
      },

      waitForConfirmation: (protocolId, timeoutMs) => {
        return new Promise((resolve) => {
          const effectiveTimeout = timeoutMs ?? 120_000;
          const timeout = setTimeout(() => {
            get().reject(protocolId);
            resolve({ type: 'reject', protocolId, timestamp: Date.now() });
          }, effectiveTimeout);

          const pending = { protocolId, resolve, timeout };
          set((state) => {
            const queue = [...state.pendingQueue.filter((entry) => entry.protocolId !== protocolId), pending];
            const nextPending = queue[0] ?? null;
            return { pendingQueue: queue, pendingConfirm: nextPending };
          });
        });
      },

      resolvePending: (action) => {
        set((state) => {
          const matching = state.pendingQueue.find((entry) => entry.protocolId === action.protocolId);
          if (!matching) return {};
          if (matching.timeout) clearTimeout(matching.timeout);
          matching.resolve(action);
          const queue = state.pendingQueue.filter((entry) => entry.protocolId !== action.protocolId);
          return { pendingQueue: queue, pendingConfirm: queue[0] ?? null };
        });
      },
    }),
    {
      name: 'gia-protocols',
      storage: createJSONStorage(() => idbStorage),
      partialize: (state) => ({
        consoleProtocols: state.consoleProtocols,
        autoConfirmTypes: state.autoConfirmTypes,
        fullAutonomy: state.fullAutonomy,
      }),
    }
  )
);
