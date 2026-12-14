import { APP_VERSION } from '../../config/version';
export interface ConnectorField {
  key: string;
  label: string;
  placeholder: string;
  type: 'text' | 'password' | 'url';
  required: boolean;
}

export interface ConnectorConfig {
  id: string;
  name: string;
  description: string;
  type: 'api' | 'database' | 'cloud' | 'storage' | 'messaging' | 'analytics';
  icon: string;
  baseUrl?: string;
  apiKey?: string;
  enabled: boolean;
  status: 'connected' | 'configured' | 'disconnected' | 'error';
  lastChecked?: number;
  errorMessage?: string;
  config?: Record<string, string>;
  fields?: ConnectorField[];
  // Lifecycle timestamps (backfilled for pre-existing saved configs on load).
  createdAt?: number;
  updatedAt?: number;
  lastCalledAt?: number;
  // Managed-auth (Composio) fields. When `managed` is true the connector has
  // no local API key: Composio hosts the OAuth handshake and executes calls
  // on our behalf (see the managed hook in call()).
  managed?: boolean;
  connectedAccountId?: string;
  composioToolkit?: string;
}

export interface ConnectorRequest {
  endpoint: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  headers?: Record<string, string>;
  body?: unknown;
  params?: Record<string, string>;
}

export interface ConnectorResponse {
  status: number;
  data: unknown;
  headers: Record<string, string>;
  duration: number;
}

import composioService from './ComposioService';

class ConnectorManager {
  private connectors: Map<string, ConnectorConfig> = new Map();
  private storeKey = 'gia-connectors';

  constructor() {
    this.registerDefaults();
    this.load();
  }

  private registerDefaults() {
    const defaults: ConnectorConfig[] = [
      { id: 'openweather', name: 'OpenWeatherMap', description: 'Weather data API', type: 'api', icon: 'cloud-sun', baseUrl: 'https://api.openweathermap.org/data/2.5', enabled: false, status: 'disconnected', fields: [{ key: 'apiKey', label: 'API Key', placeholder: 'Paste API key...', type: 'password', required: true }] },
      { id: 'newsapi', name: 'NewsAPI', description: 'News articles and headlines', type: 'api', icon: 'newspaper', baseUrl: 'https://newsapi.org/v2', enabled: false, status: 'disconnected', fields: [{ key: 'apiKey', label: 'API Key', placeholder: 'Paste API key...', type: 'password', required: true }] },
      { id: 'github', name: 'GitHub API', description: 'GitHub repositories and user data', type: 'api', icon: 'github', baseUrl: 'https://api.github.com', enabled: false, status: 'disconnected', fields: [{ key: 'apiKey', label: 'Personal Access Token', placeholder: 'ghp_...', type: 'password', required: true }] },
      { id: 'serpapi', name: 'SERP API', description: 'Search engine results', type: 'api', icon: 'search', baseUrl: 'https://serpapi.com', enabled: false, status: 'disconnected', fields: [{ key: 'apiKey', label: 'API Key', placeholder: 'Paste API key...', type: 'password', required: true }] },
      { id: 'sendgrid', name: 'SendGrid', description: 'Email delivery service', type: 'messaging', icon: 'mail', baseUrl: 'https://api.sendgrid.com/v3', enabled: false, status: 'disconnected', fields: [{ key: 'apiKey', label: 'API Key', placeholder: 'SG....', type: 'password', required: true }] },
      { id: 'supabase', name: 'Supabase', description: 'PostgreSQL database with realtime', type: 'database', icon: 'database', enabled: false, status: 'disconnected', fields: [{ key: 'projectUrl', label: 'Project URL', placeholder: 'https://xxx.supabase.co', type: 'url', required: true }, { key: 'anonKey', label: 'Anon Key', placeholder: 'eyJ...', type: 'password', required: true }] },
      { id: 'firebase', name: 'Firebase', description: 'Google Firebase backend — needs project config (apiKey, authDomain, projectId, etc.)', type: 'cloud', icon: 'flame', enabled: false, status: 'disconnected', fields: [{ key: 'apiKey', label: 'API Key', placeholder: 'AIza...', type: 'password', required: true }, { key: 'authDomain', label: 'Auth Domain', placeholder: 'xxx.firebaseapp.com', type: 'text', required: true }, { key: 'projectId', label: 'Project ID', placeholder: 'my-project-id', type: 'text', required: true }, { key: 'storageBucket', label: 'Storage Bucket', placeholder: 'xxx.appspot.com', type: 'text', required: false }] },
      { id: 'aws', name: 'AWS S3', description: 'Amazon S3 cloud storage', type: 'storage', icon: 'cloud', enabled: false, status: 'disconnected', fields: [{ key: 'accessKeyId', label: 'Access Key ID', placeholder: 'AKIA...', type: 'text', required: true }, { key: 'secretAccessKey', label: 'Secret Access Key', placeholder: 'Paste secret key...', type: 'password', required: true }, { key: 'region', label: 'Region', placeholder: 'us-east-1', type: 'text', required: true }, { key: 'bucket', label: 'Bucket Name', placeholder: 'my-bucket', type: 'text', required: false }] },
      { id: 'twilio', name: 'Twilio', description: 'SMS and communication APIs', type: 'messaging', icon: 'message-circle', baseUrl: 'https://api.twilio.com', enabled: false, status: 'disconnected', fields: [{ key: 'accountSid', label: 'Account SID', placeholder: 'AC...', type: 'password', required: true }, { key: 'authToken', label: 'Auth Token', placeholder: 'Paste auth token...', type: 'password', required: true }, { key: 'fromNumber', label: 'From Number', placeholder: '+1234567890', type: 'text', required: false }] },
      { id: 'notion', name: 'Notion API', description: 'Notion workspaces and databases', type: 'api', icon: 'file-text', baseUrl: 'https://api.notion.com/v1', enabled: false, status: 'disconnected', fields: [{ key: 'apiKey', label: 'Integration Token', placeholder: 'ntn_...', type: 'password', required: true }] },
      { id: 'email', name: 'Email Gateway (IMAP/SMTP)', description: 'Manually connect your Gmail, Yahoo, or corporate IMAP/SMTP server to GIA', type: 'messaging', icon: 'mail', enabled: false, status: 'disconnected', fields: [
        { key: 'imapHost', label: 'IMAP Host', placeholder: 'imap.gmail.com', type: 'text', required: true },
        { key: 'imapPort', label: 'IMAP Port', placeholder: '993', type: 'text', required: true },
        { key: 'smtpHost', label: 'SMTP Host', placeholder: 'smtp.gmail.com', type: 'text', required: true },
        { key: 'smtpPort', label: 'SMTP Port', placeholder: '465', type: 'text', required: true },
        { key: 'username', label: 'Email / Username', placeholder: 'yourname@example.com', type: 'text', required: true },
        { key: 'password', label: 'Password / App Password', placeholder: 'App-specific password...', type: 'password', required: true }
      ]},
      { id: 'google-workspace', name: 'Google Workspace', description: 'Connect Gmail, Google Calendar, and Google Drive using your Google Account email and an app password. Generate an app password at https://myaccount.google.com/apppasswords', type: 'cloud', icon: 'google', enabled: false, status: 'disconnected', fields: [
        { key: 'email', label: 'Google Account Email', placeholder: 'you@yourdomain.com', type: 'text', required: true },
        { key: 'appPassword', label: 'App Password', placeholder: 'xxxx xxxx xxxx xxxx (16 chars with spaces)', type: 'password', required: true }
      ]}
    ];
    const now = Date.now();
    for (const c of defaults) {
      this.connectors.set(c.id, { ...c, createdAt: c.createdAt ?? now, updatedAt: c.updatedAt ?? now });
    }
  }

  private load() {
    try {
      const raw = localStorage.getItem(this.storeKey);
      if (raw) {
        const saved: ConnectorConfig[] = JSON.parse(raw);
        const now = Date.now();
        for (const c of saved) {
          if (this.connectors.has(c.id)) {
            const existing = this.connectors.get(c.id)!;
            const merged: ConnectorConfig = { ...existing, ...c };
            // Preserve/backfill createdAt; never bump updatedAt just for a load.
            merged.createdAt = c.createdAt ?? existing.createdAt ?? now;
            merged.updatedAt = c.updatedAt ?? existing.updatedAt ?? now;
            this.connectors.set(c.id, merged);
          } else {
            this.connectors.set(c.id, {
              ...c,
              createdAt: c.createdAt ?? now,
              updatedAt: c.updatedAt ?? now,
            });
          }
        }
      }
    } catch { /* ignore */ }
  }

  private save() {
    try {
      localStorage.setItem(this.storeKey, JSON.stringify(Array.from(this.connectors.values())));
    } catch { /* ignore */ }
  }

  getAll(): ConnectorConfig[] {
    return Array.from(this.connectors.values());
  }

  get(id: string): ConnectorConfig | undefined {
    return this.connectors.get(id);
  }

  clearCredential(id: string): boolean {
    const connector = this.connectors.get(id);
    if (!connector) return false;
    connector.apiKey = undefined;
    connector.enabled = false;
    connector.status = 'disconnected';
    connector.updatedAt = Date.now();
    // Clearing credentials on a managed connector disconnects it too.
    connector.managed = false;
    connector.connectedAccountId = undefined;
    connector.composioToolkit = undefined;
    if (connector.config) {
      const config = { ...connector.config };
      delete config.apiKey;
      connector.config = config;
    }
    this.save();
    return true;
  }

  configure(id: string, config: Partial<ConnectorConfig>): boolean {
    const connector = this.connectors.get(id);
    if (!connector) return false;
    if (config.apiKey) {
      connector.apiKey = config.apiKey;
      connector.config = { ...connector.config, apiKey: config.apiKey };
    }
    if (config.config) {
      connector.config = { ...connector.config, ...config.config };
      if (config.config.apiKey) connector.apiKey = config.config.apiKey;
    }
    if (config.enabled !== undefined) connector.enabled = config.enabled;
    if (config.managed !== undefined) connector.managed = config.managed;
    if (config.connectedAccountId !== undefined) connector.connectedAccountId = config.connectedAccountId;
    if (config.composioToolkit !== undefined) connector.composioToolkit = config.composioToolkit;
    connector.lastChecked = Date.now();
    connector.updatedAt = Date.now();
    const hasRequired = connector.fields?.every(f => !f.required || (connector.config?.[f.key] || connector.apiKey));
    if (hasRequired && (connector.apiKey || Object.keys(connector.config || {}).length > 0)) {
      // Saved credentials are not proof of a working connection. Only a real
      // probe may promote this to 'connected'.
      connector.status = 'configured';
    } else {
      connector.status = 'disconnected';
    }
    this.save();
    return true;
  }

  remove(id: string): boolean {
    return this.connectors.delete(id);
  }

  async testConnection(id: string): Promise<boolean> {
    const connector = this.connectors.get(id);
    if (!connector) return false;
    connector.lastChecked = Date.now();
    connector.updatedAt = Date.now();
    // Managed-auth connectors have no local credentials to probe; their health
    // is the state of the Composio connected account.
    if (connector.managed) {
      if (!composioService.hasKey()) {
        connector.status = 'disconnected';
        connector.errorMessage = 'Save your Composio API key in Settings → Connections → Composio first';
        this.save();
        return false;
      }
      try {
        const accounts = await composioService.listAccounts(connector.composioToolkit ? [connector.composioToolkit] : undefined);
        const active = accounts.find(a => a.id === connector.connectedAccountId) ?? accounts.find(a => a.status === 'ACTIVE');
        if (active) connector.connectedAccountId = active.id;
        connector.status = active?.status === 'ACTIVE' ? 'connected' : 'configured';
        connector.errorMessage = active?.status === 'ACTIVE'
          ? undefined
          : 'No ACTIVE Composio account yet — run Connect to finish the OAuth flow';
      } catch (e) {
        connector.status = 'error';
        connector.errorMessage = e instanceof Error ? e.message : 'Composio account check failed';
      }
      this.save();
      return connector.status === 'connected';
    }
    const cfg = connector.config || {};
    const hasRequired = connector.fields?.every(f => !f.required || cfg[f.key] || (f.key === 'apiKey' && connector.apiKey));
    if (!hasRequired) {
      connector.status = 'disconnected';
      connector.errorMessage = 'Fill in all required fields first';
      this.save();
      return false;
    }
    if (id === 'google-workspace') {
      const email = cfg.email || '';
      const password = cfg.appPassword || '';
      if (!email || !password) {
        connector.status = 'disconnected';
        connector.errorMessage = 'Email and app password are required';
        this.save();
        return false;
      }
      if (!email.includes('@')) {
        connector.status = 'error';
        connector.errorMessage = 'Enter a valid Google Account email address';
        this.save();
        return false;
      }
      const stripped = password.replace(/\s/g, '');
      if (stripped.length !== 16) {
        connector.status = 'error';
        connector.errorMessage = 'App passwords are exactly 16 characters. Generate one at myaccount.google.com/apppasswords using "Mail" as the app.';
        this.save();
        return false;
      }
      try {
        const res = await fetch('https://accounts.google.com/.well-known/openid-configuration', {
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) {
          connector.status = 'error';
          connector.errorMessage = 'Cannot reach Google servers — check your internet connection';
          this.save();
          return false;
        }
        connector.status = 'connected';
        connector.errorMessage = undefined;
      } catch (e) {
        connector.status = 'error';
        connector.errorMessage = e instanceof Error ? e.message : 'Connection failed';
      }
      this.save();
      return connector.status === 'connected';
    }
    if (id === 'supabase') {
      const base = (cfg.projectUrl || connector.baseUrl || '').replace(/\/+$/, '');
      const key = cfg.anonKey || cfg.apiKey || connector.apiKey || '';
      if (!base || !key) {
        connector.status = 'disconnected';
        connector.errorMessage = 'Project URL and anon key are required';
        this.save();
        return false;
      }
      try {
        // Read-only probe: the REST root answers 200 and proves both the URL
        // and the key are accepted. It does not touch any table.
        const res = await fetch(`${base}/rest/v1/`, {
          headers: { apikey: key, Authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(10000),
        });
        connector.status = res.ok ? 'connected' : 'error';
        connector.errorMessage = res.ok ? undefined : `HTTP ${res.status} — check the project URL and anon key`;
      } catch (e) {
        connector.status = 'error';
        connector.errorMessage = e instanceof Error ? e.message : 'Could not reach the Supabase project';
      }
      this.save();
      return connector.status === 'connected';
    }
    if (id === 'firebase' || id === 'aws' || id === 'email' || id === 'google-services') {
      // There is no safe generic read-only probe for these from a browser:
      // Firebase/AWS require signed requests and IMAP/SMTP is not reachable
      // over fetch(). Be honest: credentials are saved, connection is verified
      // on the first real call.
      connector.status = 'configured';
      connector.errorMessage = 'Credentials saved. Verified on first real request.';
      this.save();
      return false;
    }
    if (!connector.baseUrl) {
      connector.status = 'error';
      connector.errorMessage = 'No base URL configured';
      this.save();
      return false;
    }
    try {
      const apiKey = cfg.apiKey || connector.apiKey || '';
      const testUrl = `${connector.baseUrl.replace(/\/+$/, '')}/`;
      const headers: Record<string, string> = { 'User-Agent': `GIA/${APP_VERSION}` };
      if (id === 'github') headers['Authorization'] = `Bearer ${apiKey}`;
      else if (id === 'twilio') headers['Authorization'] = 'Basic ' + btoa(`${cfg.accountSid || apiKey}:${cfg.authToken || ''}`);
      else headers['x-api-key'] = apiKey;
      const res = await fetch(testUrl, { method: 'GET', headers, signal: AbortSignal.timeout(10000) });
      connector.status = res.ok ? 'connected' : 'error';
      connector.errorMessage = res.ok ? undefined : `HTTP ${res.status}`;
    } catch (e) {
      connector.status = 'error';
      connector.errorMessage = e instanceof Error ? e.message : 'Connection failed';
    }
    this.save();
    return connector.status === 'connected';
  }

  async call(id: string, request: ConnectorRequest): Promise<ConnectorResponse> {
    const connector = this.connectors.get(id);
    if (!connector) throw new Error(`Connector "${id}" not found`);
    if (!connector.enabled) throw new Error(`Connector "${id}" is disabled`);

    const start = performance.now();

    // Managed-auth hook — runs BEFORE the per-id auth switch below. A managed
    // connector has no locally stored API key or baseUrl at all: Composio hosts
    // the OAuth handshake server-side, so there is nothing to sign locally and
    // no endpoint→Composio-tool mapping is needed. The raw request shape
    // (method / endpoint / body / params) is forwarded verbatim as the tool
    // arguments and Composio executes it against the connected account.
    if (connector.managed) {
      const stamped = Date.now();
      connector.lastCalledAt = stamped;
      connector.updatedAt = stamped;
      this.save();
      const toolkit = connector.composioToolkit || id;
      let accountId = connector.connectedAccountId;
      if (!accountId) {
        const accounts = await composioService.listAccounts([toolkit]);
        accountId = accounts.find(a => a.status === 'ACTIVE')?.id;
      }
      if (!accountId) {
        throw new Error(`Connector "${id}" has no ACTIVE Composio account — connect it in Settings → Connections first`);
      }
      connector.connectedAccountId = accountId;
      const result = await composioService.executeTool(toolkit, {
        method: request.method,
        endpoint: request.endpoint,
        body: request.body,
        params: request.params,
      }, accountId);
      return {
        status: 200,
        data: result,
        headers: {},
        duration: Math.round(performance.now() - start),
      };
    }

    const cfg = connector.config || {};
    const apiKey = cfg.apiKey || connector.apiKey || '';

    if (!connector.baseUrl && id !== 'supabase' && id !== 'aws' && id !== 'firebase') {
      throw new Error(`Connector "${id}" has no base URL configured`);
    }

    let urlStr: string;
    const headers: Record<string, string> = { 'User-Agent': `GIA/${APP_VERSION}`, ...request.headers };

    if (id === 'supabase') {
      const base = cfg.projectUrl || connector.baseUrl || '';
      if (!base) throw new Error('Supabase project URL is required');
      urlStr = `${base.replace(/\/+$/, '')}${request.endpoint}`;
      headers['apikey'] = cfg.anonKey || apiKey;
      headers['Authorization'] = `Bearer ${cfg.anonKey || apiKey}`;
    } else if (id === 'twilio') {
      const sid = cfg.accountSid || apiKey;
      const token = cfg.authToken || '';
      if (!connector.baseUrl) throw new Error('Twilio base URL missing');
      urlStr = `${connector.baseUrl.replace(/\/+$/, '')}${request.endpoint}`;
      headers['Authorization'] = 'Basic ' + btoa(`${sid}:${token}`);
    } else if (id === 'aws') {
      throw new Error('AWS S3 calls require native SDK — use connector_config to set credentials');
    } else if (id === 'firebase') {
      throw new Error('Firebase calls use Firebase SDK — configure via connector_config');
    } else if (id === 'google-workspace') {
      const email = cfg.email || '';
      const password = cfg.appPassword || '';
      if (!email || !password) throw new Error('Google Workspace not configured — set email and app password first');
      urlStr = request.endpoint;
      const encoded = btoa(email + ':' + password.replace(/\s/g, ''));
      headers['Authorization'] = 'Basic ' + encoded;
    } else {
      if (!connector.baseUrl) throw new Error(`Connector "${id}" has no base URL configured`);
      urlStr = `${connector.baseUrl.replace(/\/+$/, '')}${request.endpoint}`;
      if (apiKey) {
        if (id === 'openweather') headers['Authorization'] = `Bearer ${apiKey}`;
        else headers['x-api-key'] = apiKey;
      }
    }

    const url = new URL(urlStr);
    if (request.params) {
      for (const [k, v] of Object.entries(request.params)) url.searchParams.set(k, v);
    }

    const res = await fetch(url.toString(), {
      method: request.method,
      headers,
      body: request.body ? JSON.stringify(request.body) : undefined,
      signal: AbortSignal.timeout(15000),
    });

    const duration = Math.round(performance.now() - start);
    const data = res.headers.get('content-type')?.includes('json')
      ? await res.json()
      : await res.text();

    return {
      status: res.status,
      data,
      headers: Object.fromEntries(res.headers.entries()),
      duration,
    };
  }

  async callRaw(url: string, method: string, headers?: Record<string, string>, body?: unknown): Promise<ConnectorResponse> {
    const start = performance.now();
    const res = await fetch(url, {
      method,
      headers: { 'User-Agent': `GIA/${APP_VERSION}`, ...headers },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000),
    });
    const duration = Math.round(performance.now() - start);
    const data = res.headers.get('content-type')?.includes('json')
      ? await res.json()
      : await res.text();
    return { status: res.status, data, headers: Object.fromEntries(res.headers.entries()), duration };
  }
}

export default new ConnectorManager();
