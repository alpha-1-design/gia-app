import React, { useEffect, useState } from 'react';
import { AlertCircle, Check, Loader2, Pencil, Plus, Power, Trash2 } from 'lucide-react';
import { SubPageHeader } from './SubPageHeader';
import {
  removeCustomProvidersFromRegistry,
  syncCustomProvidersToRegistry,
  useCustomProviderStore,
  validateCustomProvider,
  type CustomProvider,
} from '../../services/providers/customProviders';
import { useProviderStore } from '../../store/useProviderStore';

type FormState = {
  name: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  modelListEndpoint: string;
};

const emptyForm: FormState = {
  name: '',
  baseUrl: '',
  apiKey: '',
  model: '',
  modelListEndpoint: '/v1/models',
};

const normalizeUrl = (url: string): string => url.trim().replace(/\/+$/, '');

export const CustomProvidersPage: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const customProviders = useCustomProviderStore((s) => s.customProviders);
  const addCustomProvider = useCustomProviderStore((s) => s.addCustomProvider);
  const updateCustomProvider = useCustomProviderStore((s) => s.updateCustomProvider);
  const removeCustomProvider = useCustomProviderStore((s) => s.removeCustomProvider);

  const providers = useProviderStore((s) => s.providers);
  const activeProvider = useProviderStore((s) => s.activeProvider);
  const setProviderKey = useProviderStore((s) => s.setProviderKey);
  const setProviderModel = useProviderStore((s) => s.setProviderModel);
  const setProviderBaseUrl = useProviderStore((s) => s.setProviderBaseUrl);
  const setActiveProvider = useProviderStore((s) => s.setActiveProvider);
  const fetchModels = useProviderStore((s) => s.fetchModels);

  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    syncCustomProvidersToRegistry();
  }, [customProviders]);

  const startEdit = (cp: CustomProvider) => {
    const cfg = providers[cp.id];
    setEditingId(cp.id);
    setForm({
      name: cp.name,
      baseUrl: cp.baseUrl,
      apiKey: cp.apiKey,
      model: cfg?.model ?? '',
      modelListEndpoint: cp.modelListEndpoint || '/v1/models',
    });
    setError('');
    setNotice('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm(emptyForm);
    setError('');
    setNotice('');
  };

  const buildPayload = (): Omit<CustomProvider, 'id'> => ({
    name: form.name.trim(),
    baseUrl: normalizeUrl(form.baseUrl),
    apiKey: form.apiKey,
    modelListEndpoint: form.modelListEndpoint.trim() || '/v1/models',
    modelRegex: '',
    headers: {},
    capabilities: [],
  });

  const validateForm = (): boolean => {
    if (!form.name.trim()) {
      setError('Give the provider a name.');
      return false;
    }
    if (!form.baseUrl.trim()) {
      setError('Enter the API base URL.');
      return false;
    }
    try {
      const url = new URL(normalizeUrl(form.baseUrl));
      if (!['http:', 'https:'].includes(url.protocol)) {
        setError('Base URL must start with http:// or https://.');
        return false;
      }
    } catch {
      setError('Enter a valid base URL, e.g. https://api.example.com/v1.');
      return false;
    }
    if (!form.model.trim()) {
      setError('Enter a model name (or let the endpoint list one).');
      return false;
    }
    return true;
  };

  const handleSave = async () => {
    if (!validateForm()) return;
    setBusy(true);
    setError('');
    setNotice('');

    const payload = buildPayload();
    const validation = await validateCustomProvider({
      id: editingId ?? 'new-custom',
      ...payload,
    });

    if (!validation.valid) {
      setError(validation.error || 'Could not reach the provider endpoint.');
      setBusy(false);
      return;
    }

    let id = editingId;
    if (!id) {
      id = addCustomProvider(payload);
    } else {
      updateCustomProvider(id, payload);
    }
    if (!id) return;

    syncCustomProvidersToRegistry();
    setProviderBaseUrl(id, payload.baseUrl);
    setProviderKey(id, payload.apiKey);
    setProviderModel(id, form.model.trim());

    try {
      const models = await fetchModels(id);
      if (models.length > 0) {
        const current = form.model.trim();
        const next = models.some((m) => m.id === current) ? current : models[0].id;
        setProviderModel(id, next);
      } else if (!form.model.trim()) {
        setError('The endpoint answered but returned no models. Add a model name manually and try again.');
        setBusy(false);
        return;
      }
      setActiveProvider(id);
      setEditingId(null);
      setForm(emptyForm);
      setNotice(editingId ? 'Custom provider updated.' : 'Custom provider added and selected.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load models from the custom provider.');
    } finally {
      setBusy(false);
    }
  };

  const handleUse = (id: string) => {
    const cp = customProviders.find((p) => p.id === id);
    const cfg = providers[id];
    if (!cp) return;
    setProviderBaseUrl(id, normalizeUrl(cp.baseUrl));
    setProviderKey(id, cp.apiKey);
    if (cfg?.model) setProviderModel(id, cfg.model);
    setActiveProvider(id);
    setNotice(`Using ${cp.name}.`);
    setError('');
  };

  const handleDelete = (id: string) => {
    const cp = customProviders.find((p) => p.id === id);
    if (!cp) return;
    if (!window.confirm(`Delete “${cp.name}”? Saved chat history is kept, but this provider will no longer be used.`)) return;
    removeCustomProvider(id);
    removeCustomProvidersFromRegistry([id]);
    if (activeProvider === id) setActiveProvider('opencode');
    setProviderKey(id, '');
    setProviderModel(id, '');
    setProviderBaseUrl(id, '');
    setEditingId(null);
    setForm(emptyForm);
    setNotice('Custom provider deleted.');
    setError('');
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto" style={{ background: 'var(--gia-bg)', padding: '20px 16px', gap: '16px' }}>
      <SubPageHeader title="Custom AI Providers" onBack={onBack} />

      <div className="px-3 py-3 rounded-xl text-xs leading-relaxed" style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.16)', color: 'var(--gia-muted)' }}>
        <p className="font-semibold mb-2" style={{ color: '#60a5fa' }}>Use your own OpenAI-compatible endpoint</p>
        <p className="mb-2">Point GIA at any provider that exposes <code>/v1/models</code> and <code>/v1/chat/completions</code> — including self-hosted servers, gateways, and providers not in the built-in list. The API key stays on this device.</p>
        <p className="text-[10px]">
          Base URL should end in <code>/v1</code> for most OpenAI-compatible APIs (e.g. <code>https://api.example.com/v1</code>). Leave the key blank only for a keyless endpoint.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 px-3 py-2 rounded-xl text-xs" style={{ background: 'rgba(239,68,68,0.10)', border: '1px solid rgba(239,68,68,0.22)', color: '#fca5a5' }}>
          <AlertCircle size={14} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs" style={{ background: 'rgba(34,197,94,0.10)', border: '1px solid rgba(34,197,94,0.22)', color: '#86efac' }}>
          <Check size={14} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="gia-card p-4" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold" style={{ color: 'var(--gia-text)' }}>
              {editingId ? 'Edit custom provider' : 'Add custom provider'}
            </p>
            <p className="text-[11px]" style={{ color: 'var(--gia-muted)' }}>
              OpenAI-compatible endpoint + optional key
            </p>
          </div>
          {editingId && (
            <button onClick={cancelEdit} className="text-[11px] px-2 py-1 rounded-lg" style={{ color: 'var(--gia-muted)' }}>
              Cancel
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3">
          <label className="block text-[11px]" style={{ color: 'var(--gia-muted)' }}>
            Provider name
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. My Local Gateway"
              className="mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none"
              style={{ background: 'var(--gia-surface-2)', borderColor: 'var(--gia-border-2)', color: 'var(--gia-text)' }}
            />
          </label>

          <label className="block text-[11px]" style={{ color: 'var(--gia-muted)' }}>
            Base URL
            <input
              value={form.baseUrl}
              onChange={(e) => setForm((f) => ({ ...f, baseUrl: e.target.value }))}
              placeholder="https://api.example.com/v1"
              className="mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none"
              style={{ background: 'var(--gia-surface-2)', borderColor: 'var(--gia-border-2)', color: 'var(--gia-text)' }}
            />
          </label>

          <label className="block text-[11px]" style={{ color: 'var(--gia-muted)' }}>
            API key (optional for keyless endpoints)
            <input
              type="password"
              value={form.apiKey}
              onChange={(e) => setForm((f) => ({ ...f, apiKey: e.target.value }))}
              placeholder="Paste key"
              className="mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none"
              style={{ background: 'var(--gia-surface-2)', borderColor: 'var(--gia-border-2)', color: 'var(--gia-text)' }}
            />
          </label>

          <label className="block text-[11px]" style={{ color: 'var(--gia-muted)' }}>
            Model
            <input
              value={form.model}
              onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
              placeholder="e.g. gpt-4o-mini or llama3.2"
              className="mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none"
              style={{ background: 'var(--gia-surface-2)', borderColor: 'var(--gia-border-2)', color: 'var(--gia-text)' }}
            />
          </label>

          <label className="block text-[11px]" style={{ color: 'var(--gia-muted)' }}>
            Model list endpoint <span style={{ color: 'var(--gia-muted-2)' }}>(advanced)</span>
            <input
              value={form.modelListEndpoint}
              onChange={(e) => setForm((f) => ({ ...f, modelListEndpoint: e.target.value }))}
              placeholder="/v1/models"
              className="mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none"
              style={{ background: 'var(--gia-surface-2)', borderColor: 'var(--gia-border-2)', color: 'var(--gia-text)' }}
            />
          </label>
        </div>

        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={busy}
          className="flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white disabled:opacity-40"
        >
          {busy ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
          {editingId ? 'Save & test' : 'Add & test'}
        </button>
        <p className="text-[10px]" style={{ color: 'var(--gia-muted-2)' }}>
          The test calls the model list endpoint. If it returns models, the first available model is selected unless you already entered one.
        </p>
      </div>

      <div className="flex items-center gap-2 px-1">
        <Power size={14} style={{ color: 'var(--gia-muted)' }} />
        <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--gia-muted)' }}>Your providers</span>
      </div>

      {customProviders.length === 0 ? (
        <div className="gia-card p-6 text-center text-xs" style={{ color: 'var(--gia-muted)' }}>
          No custom providers yet. Add an OpenAI-compatible endpoint above.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {customProviders.map((cp) => {
            const cfg = providers[cp.id];
            const isActive = activeProvider === cp.id;
            return (
              <div key={cp.id} className="gia-card p-4" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold truncate" style={{ color: 'var(--gia-text)' }}>{cp.name}</p>
                      {isActive && (
                        <span className="shrink-0 rounded-full px-2 py-0.5 text-[9px] font-medium" style={{ background: 'rgba(34,197,94,0.15)', color: '#86efac' }}>
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <p className="mt-1 truncate text-[11px]" style={{ color: 'var(--gia-muted)' }}>{cp.baseUrl}</p>
                    <p className="text-[11px]" style={{ color: 'var(--gia-muted)' }}>
                      Model: <span style={{ color: 'var(--gia-text)' }}>{cfg?.model || 'not set'}</span>
                      {' · '}
                      {cp.apiKey ? 'Key set' : 'Keyless'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => handleUse(cp.id)}
                      className="rounded-lg border px-2 py-1 text-[10px]"
                      style={{ borderColor: 'var(--gia-border-2)', color: 'var(--gia-text)' }}
                    >
                      Use
                    </button>
                    <button
                      onClick={() => startEdit(cp)}
                      aria-label={`Edit ${cp.name}`}
                      className="rounded-lg border p-1.5"
                      style={{ borderColor: 'var(--gia-border-2)', color: 'var(--gia-muted)' }}
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      onClick={() => handleDelete(cp.id)}
                      aria-label={`Delete ${cp.name}`}
                      className="rounded-lg border p-1.5"
                      style={{ borderColor: 'var(--gia-border-2)', color: '#f87171' }}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};