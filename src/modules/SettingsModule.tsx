import React, { useState, useRef, useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { motion } from 'motion/react';
import {
  Terminal, User, Save, ChevronRight,
  Zap, Smartphone, Sun, Moon, Sparkles, Palette,
  UserCircle, PlugZap, Battery, Cpu,   Puzzle, Info,
  Network, Bot, Activity, Download, CheckCircle, XCircle, Shield, ShieldCheck, Globe, Brain, Laptop, Search,
} from 'lucide-react';
import { useGiaStore } from '../store/useGiaStore';
import { useProviderStore } from '../store/useProviderStore';
import { isNativePlatform } from '../utils/helpers';
import { updateService, formatSize } from '../services/UpdateService';
import type { UpdateInfo, DownloadProgress } from '../services/UpdateService';
import { MCPPage } from '../components/settings/MCPPage';
import { KnowledgePage } from '../components/settings/KnowledgePage';
import { ProfileIdentityPage } from '../components/settings/ProfileIdentityPage';
import { ConnectionsPage } from '../components/settings/ConnectionsPage';
import { SystemPage } from '../components/settings/SystemPage';
import { AppearancePage } from '../components/settings/AppearancePage';
import { PermissionsPage } from '../components/settings/PermissionsPage';
import { LocalAIPage } from '../components/settings/LocalAIPage';
import { CustomProvidersPage } from '../components/settings/CustomProvidersPage';
import { UnimindPage } from '../components/settings/UnimindPage';
import { AppExtensionsPage } from '../components/settings/AppExtensionsPage';
import { AboutPage } from '../components/settings/AboutPage';
import { NeuraPage } from '../components/settings/NeuraPage';
import { NexusPage } from '../components/settings/NexusPage';
import { MicalPage } from '../components/settings/MicalPage';
import { CapabilityCenterPage } from '../components/settings/CapabilityCenterPage';
import { TerminalPage } from '../components/settings/TerminalPage';
import SettingsScrollControls from '../components/settings/SettingsScrollControls';
import { SkillsMarketplaceUI } from '../components/settings/SkillsMarketplaceSection';
import ErrorBoundary from '../components/ErrorBoundary';
import { DashboardModule } from './DashboardModule';
import { providerRegistry } from '../services/ProviderRegistry';
import { APP_VERSION } from '../config/version';
import { getProviderCapabilities, CAPABILITY_LABELS } from '../services/providers/capabilities';
import type { ProviderCapabilities } from '../services/providers/capabilities';

type SettingsPage = 'main' | 'capabilities' | 'profile-identity' | 'connections' | 'providers' | 'system' | 'appearance' | 'permissions' | 'local-ai' | 'app-extensions' | 'about' | 'dashboard' | 'neura' | 'nexus' | 'mical' | 'skills-marketplace' | 'sandbox' | 'mcp' | 'knowledge' | 'terminal' | 'unimind';

const CATEGORIES: { id: SettingsPage; icon: React.ReactNode; label: string; desc: string; sections: string; color: string }[] = [
  { id: 'capabilities', icon: <Activity size={20} />, label: 'GIA Capabilities', desc: 'See what GIA can use on this phone right now', sections: 'Live device inventory', color: '#06b6d4' },
  { id: 'profile-identity', icon: <UserCircle size={20} />, label: 'Profile & Identity', desc: 'Your profile, GIA identity, skills, memory & brain export', sections: '5 sections', color: '#a855f7' },
  { id: 'connections', icon: <PlugZap size={20} />, label: 'Connections', desc: 'API connectors, social media, gateway, browser & search', sections: '5 sections', color: '#f59e0b' },
  { id: 'providers', icon: <Cpu size={20} />, label: 'Custom AI Providers', desc: 'Add your own OpenAI-compatible endpoint and API key', sections: '1 section', color: '#3b82f6' },
  { id: 'mcp', icon: <Globe size={20} />, label: 'MCP Servers', desc: 'Model Context Protocol servers — tools, data sources & OAuth', sections: 'Server management', color: '#a855f7' },
  { id: 'knowledge', icon: <Brain size={20} />, label: 'Knowledge Base', desc: 'Upload & index documents for semantic search & RAG', sections: 'Document management', color: '#10b981' },
  { id: 'system', icon: <Battery size={20} />, label: 'System & Performance', desc: 'Security, code execution, voice, power & reliability', sections: '7 sections', color: '#34d399' },
  { id: 'appearance', icon: <Palette size={20} />, label: 'Appearance', desc: 'Working indicator & interface font', sections: '2 sections', color: '#a855f7' },
  { id: 'permissions', icon: <ShieldCheck size={20} />, label: 'Permissions', desc: 'What GIA may access — camera, location, contacts, SMS & more', sections: 'Per-permission control', color: '#f87171' },
  { id: 'local-ai', icon: <Cpu size={20} />, label: 'Local AI', desc: 'On-device LLM models & vision recognition', sections: '2 sections', color: '#22c55e' },
  { id: 'app-extensions', icon: <Puzzle size={20} />, label: 'App & Extensions', desc: 'Plugins, install APK, code history & developer settings', sections: '5 sections', color: '#a855f7' },
  { id: 'skills-marketplace', icon: <Sparkles size={20} />, label: 'Skills Marketplace', desc: 'Install, create, and manage GIA skills', sections: 'Marketplace', color: '#f59e0b' },
  { id: 'dashboard', icon: <Activity size={20} />, label: 'Dashboard', desc: 'Performance analytics, tool usage, error tracking & insights', sections: '6 sections', color: '#3b82f6' },
  { id: 'about', icon: <Info size={20} />, label: 'About', desc: 'Analytics, version info & danger zone', sections: '3 sections', color: '#94a3b8' },
  { id: 'unimind', icon: <Laptop size={20} />, label: 'Unimind', desc: 'Pair your desktop — presence, remote actions, lock & unlock across devices', sections: 'Cross-device', color: '#8b5cf6' },
];

const SETTING_INDEX: { page: SettingsPage; title: string; path: string; keywords: string; color: string }[] = [
  { page: 'terminal', title: 'Terminal & Termux', path: 'App & Extensions · Terminal', keywords: 'shell command line termux bash run linux root cli', color: '#a855f7' },
  { page: 'system', title: 'Background wake word', path: 'System & Performance · Voice', keywords: 'wake word hey jarvis listening microphone hands free background audio', color: '#ec4899' },
  { page: 'system', title: 'Voice, TTS & language', path: 'System & Performance · Voice', keywords: 'speech speak aloud tts language recognition microphone voice', color: '#ec4899' },
  { page: 'system', title: 'Power saving & battery', path: 'System & Performance · Power', keywords: 'battery drain background activity long running mode power saving energy', color: '#34d399' },
  { page: 'system', title: 'Security & app lock', path: 'System & Performance · Security', keywords: 'lock biometric fingerprint face password privacy security', color: '#34d399' },
  { page: 'system', title: 'Code execution & sandbox', path: 'System & Performance · Code', keywords: 'piston sandbox run code python endpoint', color: '#34d399' },
  { page: 'system', title: 'Tool approvals', path: 'System & Performance · Protocols', keywords: 'approval permission confirm delete command gate', color: '#34d399' },
  { page: 'appearance', title: 'Working indicator & font', path: 'Appearance', keywords: 'loading spinner indicator font typeface text style appearance', color: '#a855f7' },
  { page: 'connections', title: 'Connectors & API keys', path: 'Connections', keywords: 'api key token github supabase firebase email google services social gateway browser search', color: '#f59e0b' },
  { page: 'providers', title: 'Custom AI providers', path: 'Custom AI Providers', keywords: 'custom openai compatible endpoint api key base url model provider', color: '#3b82f6' },
  { page: 'mcp', title: 'MCP servers', path: 'MCP Servers', keywords: 'model context protocol tools data source oauth server', color: '#a855f7' },
  { page: 'knowledge', title: 'Knowledge base', path: 'Knowledge Base', keywords: 'rag documents upload index semantic search memory', color: '#10b981' },
  { page: 'permissions', title: 'App permissions', path: 'Permissions', keywords: 'camera location contacts sms microphone notification access', color: '#f87171' },
  { page: 'local-ai', title: 'On-device models', path: 'Local AI', keywords: 'local llm model download offline vision on-device', color: '#22c55e' },
  { page: 'app-extensions', title: 'Widgets, HUD & extensions', path: 'App & Extensions', keywords: 'widget hud overlay plugins apk install developer code history', color: '#a855f7' },
  { page: 'profile-identity', title: 'Profile, memory & brain export', path: 'Profile & Identity', keywords: 'name bio goals identity skills memory export backup', color: '#a855f7' },
  { page: 'dashboard', title: 'Performance dashboard', path: 'Dashboard', keywords: 'analytics performance tool usage errors insights stats', color: '#3b82f6' },
  { page: 'nexus', title: 'Nexus sub-agents', path: 'Nexus', keywords: 'agents specialists multi agent delegation personas', color: '#a855f7' },
  { page: 'neura', title: 'Neura', path: 'Neura', keywords: 'neura neural canvas generative', color: '#06b6d4' },
  { page: 'unimind', title: 'Unimind desktop pairing', path: 'Unimind', keywords: 'desktop pair presence remote lock unlock devices', color: '#8b5cf6' },
  { page: 'skills-marketplace', title: 'Skills marketplace', path: 'Skills Marketplace', keywords: 'skills install create marketplace plugins', color: '#f59e0b' },
  { page: 'about', title: 'About & updates', path: 'About', keywords: 'version update apk analytics danger zone reset', color: '#94a3b8' },
  { page: 'capabilities', title: 'Device capabilities', path: 'GIA Capabilities', keywords: 'device inventory what can gia use sensors hardware', color: '#06b6d4' },
];

const SettingsModule: React.FC = () => {
  const {
    setShowTerminal, userProfile, setUserProfile,
    theme, setTheme,
  } = useGiaStore(useShallow(s => ({
    setShowTerminal: s.setShowTerminal, userProfile: s.userProfile, setUserProfile: s.setUserProfile,
    theme: s.theme, setTheme: s.setTheme,
  })));
  const providers = useProviderStore(s => s.providers);

  const [settingsPage, setSettingsPage] = useState<SettingsPage>('main');
  const [settingsQuery, setSettingsQuery] = useState('');
  // The main list is conditionally unmounted whenever settingsPage switches to
  // a sub-page (see the `if (settingsPage === X) return <SubPage/>` block
  // below), so its scroll container is a brand-new DOM node each time you
  // come back to 'main' — scrollTop resets to 0 by default. Remember the
  // position on scroll and restore it after the container remounts.
  const mainScrollRef = useRef<HTMLDivElement>(null);
  const mainScrollPos = useRef(0);
  useEffect(() => {
    if (settingsPage === 'main' && mainScrollRef.current) {
      mainScrollRef.current.scrollTop = mainScrollPos.current;
    }
  }, [settingsPage]);
  const [editProfile, setEditProfile] = useState(false);
  const [capabilityMatrixOpen, setCapabilityMatrixOpen] = useState(false);
  const [name, setProfileName] = useState(userProfile.name);
  const [bio, setBio] = useState(userProfile.bio);
  const [goals, setGoals] = useState(userProfile.goals);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [updateState, setUpdateState] = useState<'idle' | 'downloading' | 'ready' | 'error'>('idle');
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [updateError, setUpdateError] = useState('');

  useEffect(() => {
    if (settingsPage !== 'main') return;
    updateService.checkForUpdate().then(info => {
      if (info) setUpdateInfo(info);
    });
  }, [settingsPage]);

  const handleDownload = async () => {
    if (!updateInfo) return;
    setUpdateState('downloading');
    setDownloadProgress(0);
    try {
      await updateService.downloadUpdate(updateInfo.downloadUrl, (p: DownloadProgress) => {
        setDownloadProgress(p.percent);
      });
      setUpdateState('ready');
    } catch (e) {
      setUpdateState('error');
      setUpdateError((e as Error).message);
    }
  };

  const handleInstall = async () => {
    try {
      await updateService.installUpdate();
    } catch (e) {
      setUpdateState('error');
      setUpdateError((e as Error).message);
    }
  };

  const saveProfile = () => {
    setUserProfile({ name: name.trim(), bio: bio.trim(), goals: goals.trim() });
    setEditProfile(false);
  };

  const connectedCount = Object.keys(providers).filter(p => providers[p]?.enabled).length;
  const q = settingsQuery.toLowerCase().trim();
  const match = (label: string, desc: string, extra = '') => !q || label.toLowerCase().includes(q) || desc.toLowerCase().includes(q) || extra.toLowerCase().includes(q);
  const filteredCategories = CATEGORIES.filter(c => match(c.label, c.desc, c.sections));
  const filteredIndex = q ? SETTING_INDEX.filter(item => match(item.title, item.path, item.keywords)) : [];

  // ── Sub-page routing ──────────────────────────────────────────────
  // Each sub-page gets its own named boundary. A crash on one screen (e.g.
  // Neura, which does heavy per-frame canvas work) used to take down the
  // whole Settings module and strand you with no way back except leaving
  // the module entirely; now only that screen shows a "crashed" card, with
  // the module's own back button still reachable via its Retry/Back.
  const sub = (name: string, node: React.ReactNode) => <ErrorBoundary name={name}>{node}</ErrorBoundary>;
  if (settingsPage === 'profile-identity') return sub('Profile & Identity', <ProfileIdentityPage onBack={() => setSettingsPage('main')} />);
  if (settingsPage === 'capabilities') {
    return sub('GIA Capabilities', <CapabilityCenterPage onBack={() => setSettingsPage('main')} onNavigate={(page) => {
      setSettingsPage(page as SettingsPage);
    }} />);
  }
  if (settingsPage === 'connections') return sub('Connections', <ConnectionsPage onBack={() => setSettingsPage('main')} />);
  if (settingsPage === 'providers') return sub('Custom AI Providers', <CustomProvidersPage onBack={() => setSettingsPage('main')} />);
  if (settingsPage === 'system') return sub('System & Performance', <SystemPage onBack={() => setSettingsPage('main')} />);
  if (settingsPage === 'appearance') return sub('Appearance', <AppearancePage onBack={() => setSettingsPage('main')} />);
  if (settingsPage === 'permissions') return sub('Permissions', <PermissionsPage onBack={() => setSettingsPage('main')} />);
  if (settingsPage === 'local-ai') return sub('Local AI', <LocalAIPage onBack={() => setSettingsPage('main')} />);
  if (settingsPage === 'unimind') return sub('Unimind', <UnimindPage onBack={() => setSettingsPage('main')} />);
  if (settingsPage === 'app-extensions') return sub('App & Extensions', <AppExtensionsPage onBack={() => setSettingsPage('main')} />);
  if (settingsPage === 'about') return sub('About', <AboutPage onBack={() => setSettingsPage('main')} />);
  if (settingsPage === 'dashboard') return sub('Dashboard', <DashboardModule onBack={() => setSettingsPage('main')} />);
  if (settingsPage === 'neura') return sub('Neura', <NeuraPage onBack={() => setSettingsPage('main')} />);
  if (settingsPage === 'nexus') return sub('Nexus', <NexusPage onBack={() => setSettingsPage('main')} onOpenMcp={() => setSettingsPage('mcp')} />);
  if (settingsPage === 'mical' || settingsPage === 'sandbox') return sub('Mical', <MicalPage onBack={() => setSettingsPage('main')} />);
  if (settingsPage === 'skills-marketplace') return sub('Skills Marketplace', (
    <div className="flex flex-col h-full overflow-y-auto" style={{ background: 'var(--gia-bg)', padding: '20px 16px', gap: '16px' }}>
      <div className="flex items-center gap-2">
        <button onClick={() => setSettingsPage('main')} className="p-1 rounded-lg hover:bg-white/5 transition-colors" style={{ color: 'var(--gia-muted)' }}>
          <ChevronRight size={16} style={{ transform: 'rotate(180deg)' }} />
        </button>
        <Sparkles size={16} style={{ color: '#f59e0b' }} />
        <span className="text-sm font-semibold" style={{ color: 'var(--gia-text)' }}>Skills Marketplace</span>
      </div>
      <SkillsMarketplaceUI mode="settings" onClose={() => setSettingsPage('main')} />
    </div>
  ));
  if (settingsPage === 'mcp') return sub('MCP Servers', <MCPPage onBack={() => setSettingsPage('main')} />);
  if (settingsPage === 'knowledge') return sub('Knowledge Base', <KnowledgePage onBack={() => setSettingsPage('main')} />);
  if (settingsPage === 'terminal') return sub('Root Terminal & Linux Shell', <TerminalPage onBack={() => setSettingsPage('main')} />);

  // ── Main page ────────────────────────────────────────────
  return (
    <div
      ref={mainScrollRef}
      onScroll={(e) => { mainScrollPos.current = e.currentTarget.scrollTop; }}
      className="flex flex-col h-full overflow-y-auto"
      style={{ background: 'var(--gia-bg)', padding: '20px 16px', gap: '16px' }}
    >
      {/* Settings search */}
      <div className="gia-card p-2 flex items-center gap-2">
        <Search size={14} style={{ color: 'var(--gia-muted)' }} />
        <input
          value={settingsQuery}
          onChange={e => setSettingsQuery(e.target.value)}
          placeholder="Search settings… (e.g. terminal, neura, permissions)"
          className="flex-1 bg-transparent outline-none text-xs"
          style={{ color: 'var(--gia-text)' }}
        />
        {settingsQuery && <button onClick={() => setSettingsQuery('')} className="text-[11px] px-2 py-1 rounded" style={{ color: 'var(--gia-muted)', background: 'var(--gia-surface-2)' }}>Clear</button>}
      </div>
      {/* Profile (compact) */}
      <div className="gia-card p-4" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <User size={14} style={{ color: '#a855f7' }} />
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--gia-muted)' }}>
              Your Profile
            </span>
          </div>
          <button onClick={() => setEditProfile(e => !e)}
            className="text-[11px] font-medium" style={{ color: '#a855f7' }}>
            {editProfile ? 'Cancel' : 'Edit'}
          </button>
        </div>
        {editProfile ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {[
              { label: 'Your name', val: name, set: setProfileName, placeholder: 'e.g. Samuel' },
              { label: 'About you', val: bio, set: setBio, placeholder: 'e.g. WASSCE student in Ghana' },
              { label: 'Goals', val: goals, set: setGoals, placeholder: 'e.g. Pass WASSCE, ship my app' },
            ].map(f => (
              <div key={f.label}>
                <label className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--gia-muted)', display: 'block', marginBottom: '4px' }}>{f.label}</label>
                <input className="gia-input" value={f.val} onChange={e => f.set(e.target.value)} placeholder={f.placeholder} />
              </div>
            ))}
            <button onClick={saveProfile} className="gia-btn gia-btn-primary w-full mt-1"><Save size={13} /> Save Profile</button>
          </div>
        ) : (
          <div>
            {userProfile.name ? (
              <>
                <p className="text-sm font-semibold" style={{ color: 'var(--gia-text)' }}>{userProfile.name}</p>
                {userProfile.bio && <p className="text-xs mt-0.5" style={{ color: 'var(--gia-muted)' }}>{userProfile.bio}</p>}
                {userProfile.goals && <p className="text-[11px] mt-1.5 flex items-center gap-1" style={{ color: '#a855f7' }}>✦ {userProfile.goals}</p>}
              </>
            ) : (
              <p className="text-xs" style={{ color: 'var(--gia-muted)' }}>No profile set — add your name so GIA can personalise responses.</p>
            )}
          </div>
        )}
      </div>

      {/* Update Banner */}
      {updateInfo && (
        <div className="gia-card p-4" style={{ borderColor: 'rgba(52,211,153,0.3)' }}>
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'rgba(52,211,153,0.1)', border: '1px solid rgba(52,211,153,0.25)' }}>
              {updateState === 'ready' ? <CheckCircle size={18} style={{ color: '#34d399' }} /> :
               updateState === 'error' ? <XCircle size={18} style={{ color: '#f87171' }} /> :
               <Download size={18} style={{ color: '#34d399' }} />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold" style={{ color: 'var(--gia-text)' }}>
                {updateState === 'ready' ? 'Download Complete' :
                 updateState === 'error' ? 'Download Failed' :
                 `Update Available: v${updateInfo.version}`}
              </p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--gia-muted)' }}>
                {updateState === 'ready' ? (
                  <>Tap Install to upgrade now · {formatSize(updateInfo.size)}</>
                ) :
                 updateState === 'error' ? updateError :
                 `Current: v${updateInfo.currentVersion} · ${updateInfo.releaseName} · ${formatSize(updateInfo.size)}`}
              </p>
            </div>
            {updateState === 'downloading' ? (
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: 'linear-gradient(90deg, rgba(52,211,153,0.1), rgba(16,185,129,0.2))', border: '1px solid rgba(52,211,153,0.2)' }}>
                  <motion.div 
                    className="h-full rounded-full transition-all"
                    style={{ width: `${downloadProgress}%`, background: 'linear-gradient(90deg, #34d399, #10b981)' }}
                    animate={{ background: ['linear-gradient(90deg, #34d399, #10b981)', 'linear-gradient(90deg, #10b981, #34d399)'] }}
                    transition={{ duration: 1.5, repeat: Infinity, repeatType: 'loop', ease: 'linear' }}
                  />
                </div>
                <span className="text-[10px] font-medium shrink-0" style={{ color: '#34d399' }}>{downloadProgress}%</span>
              </div>
            ) : updateState === 'ready' ? (
              <button onClick={handleInstall}
                className="px-3 py-1.5 rounded-lg text-[10px] font-semibold whitespace-nowrap"
                style={{ background: 'rgba(52,211,153,0.15)', color: '#34d399' }}>
                Install
              </button>
            ) : updateState === 'error' ? (
              <button onClick={handleDownload}
                className="px-3 py-1.5 rounded-lg text-[10px] font-semibold whitespace-nowrap"
                style={{ background: 'rgba(248,113,113,0.15)', color: '#f87171' }}>
                Retry
              </button>
            ) : (
              <button onClick={handleDownload}
                className="px-3 py-1.5 rounded-lg text-[10px] font-semibold whitespace-nowrap"
                style={{ background: 'rgba(52,211,153,0.15)', color: '#34d399' }}>
                Download
              </button>
            )}
          </div>
        </div>
      )}

      {/* Setup Guide (Android) */}
      {isNativePlatform() && (
        <div className="gia-card p-4" style={{ borderColor: 'rgba(168,85,247,0.2)' }}>
          <div className="flex items-center gap-2 mb-3">
            <Smartphone size={14} style={{ color: '#a855f7' }} />
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--gia-muted)' }}>
              Setup GIA as Personal Assistant
            </span>
          </div>
          <div className="flex flex-col gap-3">
            {[
              { num: '1', title: 'Default Assistant', desc: 'Settings → Apps → Default apps → Digital assistant app → pick GIA', note: 'Long-press home button anywhere to launch GIA', color: '#a855f7' },
              { num: '2', title: 'Accessibility Service', desc: 'Settings → Accessibility → GIA Circle-to-Search → enable', note: 'Grants screen reading, screenshots & gesture control', color: '#3b82f6' },
              { num: '3', title: 'Overlay Permission', desc: 'Settings → Apps → GIA → Display over other apps → enable', note: 'Required for floating UI elements', color: '#f59e0b' },
            ].map(step => (
              <div key={step.num} className="flex gap-3 items-start">
                <div className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-[11px] font-bold"
                  style={{ background: `${step.color}20`, color: step.color, border: `1px solid ${step.color}40` }}>
                  {step.num}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold" style={{ color: 'var(--gia-text)' }}>{step.title}</p>
                  <p className="text-[11px] mt-0.5" style={{ color: 'var(--gia-muted)' }}>{step.desc}</p>
                  <p className="text-[10px] mt-0.5" style={{ color: step.color, opacity: 0.7 }}>↳ {step.note}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Engine Room (untouched) */}
      <button
        onClick={() => setShowTerminal(true)}
        className="gia-card p-4 flex items-center gap-4 w-full text-left tap-feedback"
        style={{ transition: 'border-color 0.2s' }}
      >
        <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: '#0d0d14', border: '1px solid rgba(16,185,129,0.2)' }}>
          <Terminal size={18} style={{ color: '#34d399' }} />
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold" style={{ color: 'var(--gia-text)' }}>Engine Room</p>
          <p className="text-xs mt-0.5" style={{ color: 'var(--gia-muted)' }}>
            Connect providers · select models
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="gia-pill" style={{
            background: connectedCount > 0 ? 'rgba(16,185,129,0.1)' : 'rgba(255,255,255,0.05)',
            color: connectedCount > 0 ? '#34d399' : 'var(--gia-muted)',
            border: `1px solid ${connectedCount > 0 ? 'rgba(16,185,129,0.2)' : 'var(--gia-border)'}`,
          }}>
            {connectedCount}/{providerRegistry.getAllIds().length}
          </span>
          <ChevronRight size={14} style={{ color: 'var(--gia-muted)' }} />
        </div>
      </button>

      {/* Terminal */}
      <button onClick={() => setSettingsPage('terminal')} className="gia-card p-4 flex items-center gap-4 w-full text-left tap-feedback"
        style={{ transition: 'border-color 0.2s' }}>
        <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: '#0d0d14', border: '1px solid rgba(168,85,247,0.25)' }}>
          <Terminal size={18} style={{ color: '#a855f7' }} />
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold" style={{ color: 'var(--gia-text)' }}>Terminal</p>
          <p className="text-xs mt-0.5" style={{ color: 'var(--gia-muted)' }}>
            Manual command shell · chat with GIA · packages & root environment
          </p>
        </div>
        <ChevronRight size={14} style={{ color: 'var(--gia-muted)' }} />
      </button>

      {/* MCP Servers */}
      <button onClick={() => setSettingsPage('mcp')} className="gia-card p-4 flex items-center justify-between" style={{ cursor: 'pointer' }}>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg" style={{ background: 'rgba(168,85,247,0.15)' }}>
            <Globe size={18} style={{ color: '#a855f7' }} />
          </div>
          <div>
            <p className="text-sm font-semibold" style={{ color: 'var(--gia-text)' }}>MCP Servers</p>
            <p className="text-xs" style={{ color: 'var(--gia-muted)' }}>Model Context Protocol servers — tools, data sources & OAuth</p>
          </div>
        </div>
        <ChevronRight size={16} style={{ color: 'var(--gia-muted)' }} />
      </button>

      {/* Provider Capability Matrix — one row per registered provider (22),
          each computing capability flags from the registry. Rendering this
          unconditionally made it dead weight on every single visit to
          Settings main, whether or not anyone ever looks at it. Collapsed by
          default; the table itself isn't mounted until expanded. */}
      <div className="gia-card p-4">
        <button
          onClick={() => setCapabilityMatrixOpen(o => !o)}
          className="w-full flex items-center justify-between"
          style={{ color: 'var(--gia-text)' }}
        >
          <h3 className="text-sm font-semibold flex items-center" style={{ color: 'var(--gia-text)' }}>
            <Zap size={14} className="inline mr-2" style={{ color: '#f59e0b' }} />
            Provider Capabilities
          </h3>
          <ChevronRight size={16} style={{ color: 'var(--gia-muted)', transform: capabilityMatrixOpen ? 'rotate(90deg)' : undefined, transition: 'transform 0.15s' }} />
        </button>
        {!capabilityMatrixOpen && (
          <p className="text-xs mt-1" style={{ color: 'var(--gia-muted)' }}>
            Tap to compare what each connected provider supports (vision, tools, streaming, and more).
          </p>
        )}
        {capabilityMatrixOpen && (
        <>
        <div className="overflow-x-auto mt-3">
          <table className="w-full text-xs">
            <thead>
              <tr>
                <th className="text-left py-2 pr-3 font-medium" style={{ color: 'var(--gia-muted)' }}>Provider</th>
                {Object.entries(CAPABILITY_LABELS).map(([key, cap]) => (
                  <th key={key} className="px-2 py-2 text-center font-medium" style={{ color: 'var(--gia-muted)' }} title={cap.label}>{cap.icon}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {providerRegistry.getAllIds().map(id => {
                const p = providers[id];
                const model = p?.model || providerRegistry.getDefaultModel(id);
                const listingType = providerRegistry.getListingType(id);
                // Use the static vision/tools flags the registry ships for
                // known models so the matrix reflects the ACTUAL model, not
                // just the provider type.
                const modelDef = providerRegistry.getModels(id).find(m => m.id === model);
                const caps = getProviderCapabilities(listingType, model, modelDef?.vision, modelDef?.tools, providers[id]?.imageModel || providerRegistry.getImageModel(id));
                return (
                  <tr key={id} className="border-t" style={{ borderColor: 'var(--gia-border)' }}>
                    <td className="py-2 pr-3">
                      <span className="block font-medium" style={{ color: 'var(--gia-text)' }}>{providerRegistry.getLabel(id)}</span>
                      <span className="block text-[9px] max-w-[140px] truncate" style={{ color: 'var(--gia-muted-2)' }} title={model}>{model}</span>
                    </td>
                    {(Object.keys(CAPABILITY_LABELS) as Array<keyof ProviderCapabilities>).map(key => (
                      <td key={key} className="px-2 py-2 text-center">
                        {caps[key] ? <span className="text-green-400">✓</span> : <span className="opacity-20">—</span>}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-[10px] mt-2" style={{ color: 'var(--gia-muted)' }}>
          Based on provider type and selected model. Update model in Engine Room for accurate results.
        </p>
        </>
        )}
      </div>

      {/* Theme */}
      <div className="gia-card p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'rgba(168,85,247,0.08)', border: '1px solid rgba(168,85,247,0.15)' }}>
              {theme === 'light' ? <Sun size={18} style={{ color: '#a855f7' }} /> : theme === 'obsidian-aurora' ? <Sparkles size={18} style={{ color: '#06b6d4' }} /> : <Moon size={18} style={{ color: '#a855f7' }} />}
            </div>
            <div>
              <p className="text-sm font-semibold" style={{ color: 'var(--gia-text)' }}>Theme</p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--gia-muted)' }}>{theme === 'light' ? 'Light' : theme === 'dark' ? 'Dark' : theme === 'obsidian-aurora' ? 'Obsidian Aurora' : 'System default'}</p>
            </div>
          </div>
          <div className="flex gap-1 flex-wrap justify-end">
            {(['dark', 'light', 'obsidian-aurora', 'system'] as const).map(t => (
              <button key={t} onClick={() => setTheme(t)}
                className="px-3 py-1.5 rounded-lg text-[10px] font-medium transition-all"
                style={{
                  background: theme === t
                    ? t === 'obsidian-aurora' ? 'rgba(6,182,212,0.15)' : 'rgba(168,85,247,0.15)'
                    : 'rgba(255,255,255,0.04)',
                  color: theme === t
                    ? t === 'obsidian-aurora' ? '#06b6d4' : '#a855f7'
                    : 'var(--gia-muted)',
                  border: `1px solid ${theme === t
                    ? t === 'obsidian-aurora' ? 'rgba(6,182,212,0.25)' : 'rgba(168,85,247,0.25)'
                    : 'transparent'}`,
                  textTransform: 'capitalize',
                }}>{t.replace('-', ' ')}</button>
            ))}
          </div>
        </div>
      </div>

      {/* Direct matches for individual settings, not just category cards */}
      {q && filteredIndex.length > 0 && (
        <>
          <p className="text-xs font-semibold uppercase tracking-wider px-1" style={{ color: 'var(--gia-muted)' }}>
            Matching settings
          </p>
          <div className="flex flex-col gap-2">
            {filteredIndex.slice(0, 8).map(item => (
              <button
                key={`${item.page}-${item.title}`}
                onClick={() => setSettingsPage(item.page)}
                className="gia-card px-3 py-2.5 flex items-center gap-3 w-full text-left tap-feedback"
              >
                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: item.color }} />
                <span className="flex-1 min-w-0">
                  <span className="block text-xs font-semibold truncate" style={{ color: 'var(--gia-text)' }}>{item.title}</span>
                  <span className="block text-[10px] truncate" style={{ color: 'var(--gia-muted)' }}>{item.path}</span>
                </span>
                <ChevronRight size={13} style={{ color: 'var(--gia-muted)' }} />
              </button>
            ))}
          </div>
        </>
      )}

      {/* Category grid */}
      <p className="text-xs font-semibold uppercase tracking-wider px-1" style={{ color: 'var(--gia-muted)' }}>
        All Settings
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {filteredCategories.length === 0 && filteredIndex.length === 0 && q ? (
          <p className="text-xs text-center py-4 col-span-full" style={{ color: 'var(--gia-muted)' }}>No settings match “{settingsQuery}”</p>
        ) : (
          filteredCategories.map(cat => (
          <button key={cat.id} onClick={() => setSettingsPage(cat.id)}
            className="gia-card p-4 flex items-start gap-4 w-full text-left tap-feedback"
            style={{ transition: 'border-color 0.2s' }}>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: '#0d0d14', border: `1px solid ${cat.color}30` }}>
              <span style={{ color: cat.color }}>{cat.icon}</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold" style={{ color: 'var(--gia-text)' }}>{cat.label}</p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--gia-muted)' }}>{cat.desc}</p>
              <span className="text-[9px] mt-1 inline-block px-1.5 py-0.5 rounded" style={{ background: `${cat.color}15`, color: cat.color }}>
                {cat.sections}
              </span>
            </div>
            <ChevronRight size={14} style={{ color: 'var(--gia-muted)', flexShrink: 0, marginTop: 4 }} />
          </button>
          ))
        )}
      </div>

      {/* Neura + Nexus cards */}
      <p className="text-xs font-semibold uppercase tracking-wider px-1" style={{ color: 'var(--gia-muted)' }}>
        Intelligence
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button onClick={() => setSettingsPage('neura')}
          className="gia-card p-4 flex items-start gap-4 w-full text-left tap-feedback"
          style={{ transition: 'border-color 0.2s' }}>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: '#0d0d14', border: '1px solid #a855f730' }}>
            <Network size={20} style={{ color: '#a855f7' }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold" style={{ color: 'var(--gia-text)' }}>Neura</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--gia-muted)' }}>Knowledge graph, search & indexed intelligence</p>
            <span className="text-[9px] mt-1 inline-block px-1.5 py-0.5 rounded" style={{ background: '#a855f715', color: '#a855f7' }}>
              Graph · Search · Sources
            </span>
          </div>
          <ChevronRight size={14} style={{ color: 'var(--gia-muted)', flexShrink: 0, marginTop: 4 }} />
        </button>
        <button onClick={() => setSettingsPage('nexus')}
          className="gia-card p-4 flex items-start gap-4 w-full text-left tap-feedback"
          style={{ transition: 'border-color 0.2s' }}>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: '#0d0d14', border: '1px solid #10b98130' }}>
            <Bot size={20} style={{ color: '#10b981' }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold" style={{ color: 'var(--gia-text)' }}>Nexus</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--gia-muted)' }}>Sub-agent command center & tuning</p>
            <span className="text-[9px] mt-1 inline-block px-1.5 py-0.5 rounded" style={{ background: '#10b98115', color: '#10b981' }}>
              Agents · Stats · Tuning
            </span>
          </div>
          <ChevronRight size={14} style={{ color: 'var(--gia-muted)', flexShrink: 0, marginTop: 4 }} />
        </button>
      </div>

      {/* Mical card */}
      <p className="text-xs font-semibold uppercase tracking-wider px-1" style={{ color: 'var(--gia-muted)' }}>
        Mical
      </p>
      <div className="grid grid-cols-1 gap-3">
        <button onClick={() => setSettingsPage('mical')}
          className="gia-card p-4 flex items-start gap-4 w-full text-left tap-feedback"
          style={{ transition: 'border-color 0.2s' }}>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: '#0d0d14', border: '1px solid #ef444430' }}>
            <Shield size={20} style={{ color: '#ef4444' }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold" style={{ color: 'var(--gia-text)' }}>Mical</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--gia-muted)' }}>Alpine Sandbox build environment, live security scan, ports, firewall & threat intelligence</p>
            <span className="text-[9px] mt-1 inline-block px-1.5 py-0.5 rounded font-medium" style={{ background: '#34d39915', color: '#34d399' }}>
              Scan · Sandbox · Firewall · Threat
            </span>
          </div>
          <ChevronRight size={14} style={{ color: 'var(--gia-muted)', flexShrink: 0, marginTop: 4 }} />
        </button>
      </div>

      {/* Version */}
      <p className="text-center text-[10px] pb-4 pt-2" style={{ color: 'var(--gia-muted-2)' }}>
        GIA v{APP_VERSION} · Built by Samuel Mensah · Alpha-1 Studio, Ghana
      </p>

      <SettingsScrollControls scrollRef={mainScrollRef} />
    </div>
  );
};

export default SettingsModule;
