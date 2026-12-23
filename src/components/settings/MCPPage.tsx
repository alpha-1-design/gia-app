import React, { useState, useEffect } from 'react';
import { logger } from '../../utils/logger';
import { Plus, X, Power, PowerOff, Loader2, Globe, Terminal, Lock, PlugZap, FlaskConical } from 'lucide-react';
import { useMCPStore, type MCPServerConfig, type MCPStoreState } from '../../store/useMCPStore';
import MCPManager from '../../services/MCPManager';
import { isNativePlatform } from '../../utils/helpers';
import { SubPageHeader } from './SubPageHeader';

export const MCPPage: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const servers = useMCPStore((s: MCPStoreState) => s.servers);
  const connections = useMCPStore((s: MCPStoreState) => s.connections);
  const addServer = useMCPStore((s: MCPStoreState) => s.addServer);
  const removeServer = useMCPStore((s: MCPStoreState) => s.removeServer);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTransport, setNewTransport] = useState<'sse' | 'stdio'>('sse');
  const [newUrl, setNewUrl] = useState('');
  const [newCommand, setNewCommand] = useState('');
  const [newArgs, setNewArgs] = useState('');
  const [newOAuthUrl, setNewOAuthUrl] = useState('');
  const [newOAuthClientId, setNewOAuthClientId] = useState('');
  const [newOAuthRedirectUri, setNewOAuthRedirectUri] = useState('gia://mcp-oauth-callback');
  const [newOAuthScopes, setNewOAuthScopes] = useState('openid profile email');
  const [newApiKey, setNewApiKey] = useState('');
  const [connecting, setConnecting] = useState<string | null>(null);
  const [testing, setTesting] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ id: string; ok: boolean; message: string } | null>(null);
  const native = isNativePlatform();

  useEffect(() => {
    MCPManager.init().catch((e) => { logger.error('[MCPPage] MCPManager init failed:', e); });
  }, []);

  const handleConnect = async (id: string) => {
    setConnecting(id);
    try {
      await MCPManager.connect(id);
    } catch { /* Error state set in MCPManager */ }
    setConnecting(null);
  };

  const handleDisconnect = async (id: string) => {
    await MCPManager.disconnect(id);
  };

  const handleTest = async (server: MCPServerConfig) => {
    setTesting(server.id);
    setTestResult(null);
    try {
      await MCPManager.connect(server.id);
      const conn = useMCPStore.getState().connections[server.id];
      setTestResult({ id: server.id, ok: true, message: `Connected · ${conn?.toolCount ?? 0} tools` });
    } catch (error) {
      setTestResult({ id: server.id, ok: false, message: error instanceof Error ? error.message : 'Connection failed' });
    } finally {
      setTesting(null);
    }
  };

  const addQuickServer = (preset: { name: string; transport: 'stdio' | 'sse'; command?: string; args?: string[]; url?: string; env?: string; desc: string; needsToken?: boolean }) => {
    const name = `MCP ${preset.name}`;
    if (preset.needsToken) {
      // This server requires a token before it can connect (e.g. a GitHub
      // PAT). There's no "paste a token onto an already-added server" UI
      // yet, so rather than add a server that will just fail to connect,
      // pre-fill the manual form and let the user finish it in one step.
      setNewName(name);
      setNewTransport(preset.transport);
      setNewUrl(preset.url || '');
      setNewCommand(preset.command || '');
      setNewArgs((preset.args || []).join(' '));
      setShowAdd(true);
      return;
    }
    addServer({
      name,
      transport: preset.transport,
      url: preset.url || '',
      command: preset.command || '',
      args: preset.args || [],
      oauthUrl: '',
      oauthClientId: '',
      oauthRedirectUri: '',
      oauthScopes: '',
      enabled: false,
      autoConnect: false,
    });
  };

  const handleAdd = () => {
    if (newTransport === 'sse' && !newUrl.trim()) return;
    if (newTransport === 'stdio' && !newCommand.trim()) return;
    const fallbackName = newTransport === 'sse' ? newUrl.trim() : newCommand.trim();
    addServer({
      name: newName.trim() || fallbackName,
      transport: newTransport,
      url: newTransport === 'sse' ? newUrl.trim() : '',
      command: newTransport === 'stdio' ? newCommand.trim() : '',
      args: newTransport === 'stdio' && newArgs.trim() ? newArgs.split(' ').filter(Boolean) : [],
      enabled: false,
      autoConnect: false,
      oauthUrl: newOAuthUrl.trim() || undefined,
      oauthClientId: newOAuthClientId.trim() || undefined,
      oauthRedirectUri: newOAuthRedirectUri.trim() || undefined,
      oauthScopes: newOAuthScopes.trim() || undefined,
      // Static bearer token, for servers like GitHub's hosted remote MCP that
      // accept a plain PAT and don't require registering a full OAuth app.
      // MCPClient attaches this as `Authorization: Bearer <token>` on every
      // SSE/POST request (see MCPClient._createSSETransport).
      accessToken: newApiKey.trim() || undefined,
    });
    setNewName('');
    setNewUrl('');
    setNewCommand('');
    setNewArgs('');
    setNewOAuthUrl('');
    setNewOAuthClientId('');
    setNewOAuthRedirectUri('gia://mcp-oauth-callback');
    setNewOAuthScopes('openid profile email');
    setNewApiKey('');
    setShowAdd(false);
  };

  const connectedCount = servers.filter((s: MCPServerConfig) => connections[s.id]?.status === 'connected').length;

  return (
    <div className="flex flex-col h-full overflow-y-auto" style={{ background: 'var(--gia-bg)', padding: '20px 16px', gap: '16px' }}>
      <SubPageHeader title="MCP Servers" onBack={onBack} />

      <div className="px-3 py-3 rounded-xl text-xs leading-relaxed" style={{ background: 'rgba(168,85,247,0.08)', border: '1px solid rgba(168,85,247,0.15)', color: 'var(--gia-muted)' }}>
        <p className="font-semibold mb-2" style={{ color: '#a855f7' }}>About MCP Servers</p>
        <p className="mb-2">MCP (Model Context Protocol) servers extend GIA's capabilities by connecting to external tools, data sources, and services.</p>
        <p className="mb-2">{native ? 'On this phone, hosted HTTP/SSE servers work directly. Local stdio servers require the on-device terminal and may be unavailable until the Linux environment is installed.' : 'This browser can connect to hosted HTTP/SSE servers. Local stdio servers require a desktop or configured local runtime.'}</p>
        <p className="mb-2">Open-source MCP servers to try: <strong style={{ color: '#a855f7' }}>Filesystem</strong> (local file access), <strong style={{ color: '#a855f7' }}>GitHub</strong> (repos + issues, hosted by GitHub — needs a personal access token), <strong style={{ color: '#a855f7' }}>Memory</strong> (knowledge graph memory).</p>
        <p className="text-[10px]" style={{ color: 'var(--gia-muted-2)' }}>OAuth-enabled servers support authentication flows. Click “Auth” on any OAuth-configured server to connect via your browser. Use <strong style={{ color: 'var(--gia-text)' }}>Test</strong> to connect and list tools; OAuth servers may open a browser.</p>
      </div>

      {/* Popular Open-Source MCP Servers - Quick Add.
          Verified against npm/registry.npmjs.org before shipping this list
          (2026-08-17): @modelcontextprotocol/server-github, -slack, and
          -postgres are all officially deprecated ("Package no longer
          supported"), and @modelcontextprotocol/server-fetch doesn't exist
          as an npm package at all -- tapping any of those four used to
          silently fail. GitHub now points at their actual current setup
          (a hosted remote endpoint + bearer token), and the three
          unmaintained/nonexistent ones were dropped rather than guessed at
          with unverified replacements. */}
      <div className="flex flex-wrap gap-2 mb-4">
        {[
          { name: 'Filesystem', transport: 'stdio' as const, command: 'npx', args: ['-y', '@modelcontextprotocol/server-filesystem', '/workspace'], desc: 'Local file access' },
          { name: 'GitHub', transport: 'sse' as const, url: 'https://api.githubcopilot.com/mcp/', desc: 'GitHub repos & issues (hosted, needs a PAT)', needsToken: true },
          { name: 'Memory', transport: 'stdio' as const, command: 'npx', args: ['-y', '@modelcontextprotocol/server-memory'], desc: 'Knowledge graph memory' },
        ].map((preset, i) => (
          <button key={i} onClick={() => addQuickServer(preset)}
            disabled={native && preset.transport === 'stdio'}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-40"
            style={{ background: 'rgba(168,85,247,0.1)', color: '#a855f7', border: '1px solid rgba(168,85,247,0.2)' }}>
            <Plus size={12} /> {preset.name}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2 px-1">
        <PlugZap size={14} style={{ color: '#a855f7' }} />
        <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--gia-muted)' }}>Servers ({connectedCount}/{servers.length} connected)</span>
      </div>

      {servers.length === 0 && (
        <div className="text-center py-8 text-xs" style={{ color: 'var(--gia-muted)' }}>
          No MCP servers configured. Click "Add Server" to get started.
        </div>
      )}

      {servers.map((server: MCPServerConfig) => {
        const conn = connections[server.id];
        const status = conn?.status || 'disconnected';

        return (
          <div key={server.id} className="gia-card p-4" style={{ borderLeft: `3px solid ${status === 'connected' ? '#22c55e' : status === 'error' ? '#ef4444' : 'var(--gia-border)'}` }}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                {server.transport === 'sse' ? <Globe size={14} style={{ color: '#a855f7' }} /> : <Terminal size={14} style={{ color: '#f59e0b' }} />}
                <span className="text-sm font-semibold" style={{ color: 'var(--gia-text)' }}>{server.name}</span>
              </div>
              <div className="flex items-center gap-2">
                {status === 'connected' && <span className="text-[10px] font-medium px-2 py-0.5 rounded-full" style={{ background: 'rgba(34,197,94,0.15)', color: '#22c55e' }}>Connected</span>}
                {status === 'connecting' && <span className="text-[10px] font-medium px-2 py-0.5 rounded-full flex items-center gap-1" style={{ background: 'rgba(245,158,11,0.15)', color: '#f59e0b' }}><Loader2 size={10} className="animate-spin" />Connecting</span>}
                {status === 'error' && <span className="text-[10px] font-medium px-2 py-0.5 rounded-full" style={{ background: 'rgba(239,68,68,0.15)', color: '#ef4444' }}>Error</span>}
                {status === 'disconnected' && <span className="text-[10px] font-medium px-2 py-0.5 rounded-full" style={{ background: 'rgba(148,163,184,0.1)', color: 'var(--gia-muted)' }}>Offline</span>}
              </div>
            </div>
            <div className="flex items-center gap-2 mt-2">
              {status !== 'connected' && status !== 'connecting' && (
                <button onClick={() => handleConnect(server.id)} disabled={connecting === server.id}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
                  style={{ background: 'rgba(168,85,247,0.15)', color: '#a855f7' }}>
                  {connecting === server.id ? <Loader2 size={12} className="animate-spin" /> : <Power size={12} />}
                  Connect
                </button>
              )}
              {status === 'connected' && (
                <button onClick={() => handleDisconnect(server.id)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
                  style={{ background: 'rgba(239,68,68,0.15)', color: '#ef4444' }}>
                  <PowerOff size={12} /> Disconnect
                </button>
              )}
              {server.oauthUrl && (
                <button onClick={() => MCPManager.connect(server.id)}
                  className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium transition-colors"
                  style={{ background: 'rgba(59,130,246,0.15)', color: '#3b82f6' }}>
                  <Lock size={12} /> Auth
                </button>
              )}
              <button onClick={() => void handleTest(server)}
                disabled={testing === server.id || connecting === server.id || status === 'connecting'}
                className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-40"
                style={{ background: 'rgba(59,130,246,0.12)', color: '#60a5fa' }}>
                {testing === server.id ? <Loader2 size={12} className="animate-spin" /> : <FlaskConical size={12} />} Test
              </button>
              <button onClick={() => removeServer(server.id)}
                className="ml-auto p-1 rounded-lg hover:bg-white/5 transition-colors" style={{ color: 'var(--gia-muted)' }}>
                <X size={14} />
              </button>
            </div>
            <div className="text-[10px] mt-2" style={{ color: 'var(--gia-muted-2)' }}>
              Transport: {server.transport} · {server.url ? `URL: ${server.url}` : server.command ? `CMD: ${server.command}` : 'No config'}
            </div>
            {testResult?.id === server.id && (
              <div className={`mt-2 text-[10px] leading-relaxed ${testResult.ok ? 'text-emerald-400' : 'text-red-400'}`}>
                {testResult.ok ? '✓' : '×'} {testResult.message}
              </div>
            )}
          </div>
        );
      })}

      {!showAdd && (
        <button onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 justify-center w-full py-3 rounded-xl border border-dashed transition-colors"
          style={{ borderColor: 'var(--gia-border)', color: 'var(--gia-muted)' }}>
          <Plus size={16} /> Add Server
        </button>
      )}

      {showAdd && (
        <div className="gia-card p-4" style={{ border: '1px solid var(--gia-border)' }}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold" style={{ color: 'var(--gia-text)' }}>Add MCP Server</span>
            <button onClick={() => setShowAdd(false)} className="p-1 rounded-lg hover:bg-white/5" style={{ color: 'var(--gia-muted)' }}>
              <X size={14} />
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-[11px] font-medium block mb-1" style={{ color: 'var(--gia-muted)' }}>Name</label>
              <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="My MCP Server" className="w-full rounded-lg px-3 py-2 text-sm" style={{ background: 'var(--gia-surface)', border: '1px solid var(--gia-border)', color: 'var(--gia-text)', outline: 'none' }} />
            </div>

            <div>
              <label className="text-[11px] font-medium block mb-1" style={{ color: 'var(--gia-muted)' }}>Transport</label>
              <div className="flex gap-2">
                {(['sse', 'stdio'] as const).map(t => {
                  const isActive = newTransport === t;
                  return (
                    <button key={t} onClick={() => setNewTransport(t)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors ${isActive ? 'ring-1 ring-offset-1 ring-violet-500' : ''}`}
                      style={isActive ? { background: 'rgba(168,85,247,0.2)', color: '#a855f7' } : { background: 'var(--gia-surface)', color: 'var(--gia-muted)' }}>
                      {t === 'sse' ? <Globe size={12} className="inline mr-1" /> : <Terminal size={12} className="inline mr-1" />}{t.toUpperCase()}
                    </button>
                  );
                })}
              </div>
            </div>

            {newTransport === 'sse' && (
              <div>
                <label className="text-[11px] font-medium block mb-1" style={{ color: 'var(--gia-muted)' }}>URL *</label>
                <input value={newUrl} onChange={e => setNewUrl(e.target.value)} placeholder="https://example.com/mcp" className="w-full rounded-lg px-3 py-2 text-sm" style={{ background: 'var(--gia-surface)', border: '1px solid var(--gia-border)', color: 'var(--gia-text)', outline: 'none' }} />
              </div>
            )}

            {newTransport === 'stdio' && (
              <>
                <div>
                  <label className="text-[11px] font-medium block mb-1" style={{ color: 'var(--gia-muted)' }}>Command *</label>
                  <input value={newCommand} onChange={e => setNewCommand(e.target.value)} placeholder="npx -y @modelcontextprotocol/server-filesystem" className="w-full rounded-lg px-3 py-2 text-sm" style={{ background: 'var(--gia-surface)', border: '1px solid var(--gia-border)', color: 'var(--gia-text)', outline: 'none' }} />
                </div>
                <div>
                  <label className="text-[11px] font-medium block mb-1" style={{ color: 'var(--gia-muted)' }}>Args (space-separated)</label>
                  <input value={newArgs} onChange={e => setNewArgs(e.target.value)} placeholder="/path/to/data" className="w-full rounded-lg px-3 py-2 text-sm" style={{ background: 'var(--gia-surface)', border: '1px solid var(--gia-border)', color: 'var(--gia-text)', outline: 'none' }} />
                </div>
              </>
            )}

            <div className="border-t pt-3" style={{ borderColor: 'var(--gia-border)' }}>
              <label className="flex items-center gap-2 text-xs font-semibold mb-2" style={{ color: '#22c55e' }}>
                <Lock size={12} /> API Key / Bearer Token (optional)
              </label>
              <input value={newApiKey} onChange={e => setNewApiKey(e.target.value)} placeholder="Paste a PAT or API key, e.g. ghp_..." type="password" className="w-full rounded-lg px-3 py-1.5 text-xs" style={{ background: 'var(--gia-surface)', border: '1px solid var(--gia-border)', color: 'var(--gia-text)', outline: 'none' }} />
              <p className="text-[9px] mt-1" style={{ color: 'var(--gia-muted)' }}>Sent as an Authorization: Bearer header. Use this for servers (like GitHub's hosted MCP) that accept a plain token instead of a full OAuth flow.</p>
            </div>

            <div className="border-t pt-3" style={{ borderColor: 'var(--gia-border)' }}>
              <label className="flex items-center gap-2 text-xs font-semibold mb-2" style={{ color: '#3b82f6' }}>
                <Lock size={12} /> OAuth Configuration (optional)
              </label>
              <div className="space-y-2">
                <input value={newOAuthUrl} onChange={e => setNewOAuthUrl(e.target.value)} placeholder="OAuth Authorization URL" className="w-full rounded-lg px-3 py-1.5 text-xs" style={{ background: 'var(--gia-surface)', border: '1px solid var(--gia-border)', color: 'var(--gia-text)', outline: 'none' }} />
                <input value={newOAuthClientId} onChange={e => setNewOAuthClientId(e.target.value)} placeholder="Client ID" className="w-full rounded-lg px-3 py-1.5 text-xs" style={{ background: 'var(--gia-surface)', border: '1px solid var(--gia-border)', color: 'var(--gia-text)', outline: 'none' }} />
                <input value={newOAuthRedirectUri} onChange={e => setNewOAuthRedirectUri(e.target.value)} placeholder="Redirect URI" className="w-full rounded-lg px-3 py-1.5 text-xs" style={{ background: 'var(--gia-surface)', border: '1px solid var(--gia-border)', color: 'var(--gia-text)', outline: 'none' }} />
                <input value={newOAuthScopes} onChange={e => setNewOAuthScopes(e.target.value)} placeholder="Scopes" className="w-full rounded-lg px-3 py-1.5 text-xs" style={{ background: 'var(--gia-surface)', border: '1px solid var(--gia-border)', color: 'var(--gia-text)', outline: 'none' }} />
              </div>
            </div>

            <button onClick={handleAdd}
              className="w-full py-2 rounded-lg text-sm font-medium transition-colors"
              style={{ background: '#a855f7', color: '#fff' }}>
              Add Server
            </button>
          </div>
        </div>
      )}
    </div>
  );
};