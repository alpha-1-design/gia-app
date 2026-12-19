import React from 'react';
import { Activity, Check, Type } from 'lucide-react';
import { useGiaStore } from '../../store/useGiaStore';
import { SubPageHeader } from './SubPageHeader';

type IndicatorStyle =
  | 'caret'
  | 'pulse'
  | 'bars'
  | 'spinner'
  | 'dots'
  | 'ellipsis'
  | 'orbit'
  | 'flip';
type FontChoice = 'dm-sans' | 'inter' | 'system' | 'serif' | 'mono';

const INDICATORS: { id: IndicatorStyle; label: string; desc: string; preview: React.ReactNode }[] = [
  {
    id: 'caret',
    label: 'Caret',
    desc: 'Block cursor + shimmering status',
    preview: <span className="stream-cursor text-sm">▋</span>,
  },
  {
    id: 'pulse',
    label: 'Pulse',
    desc: 'Soft pulsing dot',
    preview: <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: '#e4e4e7' }} />,
  },
  {
    id: 'bars',
    label: 'Bars',
    desc: 'Three animated bars',
    preview: (
      <span className="flex items-end gap-[2px] h-3">
        {[0, 1, 2].map(i => (
          <span key={i} className="w-[3px] rounded-full bg-current animate-pulse" style={{ height: `${5 + i * 3}px`, animationDelay: `${i * 130}ms` }} />
        ))}
      </span>
    ),
  },
  {
    id: 'spinner',
    label: 'Spinner',
    desc: 'Minimal rotating ring',
    preview: <span className="w-3 h-3 rounded-full border-2 border-zinc-400 border-t-transparent animate-spin" />,
  },
  {
    id: 'dots',
    label: 'Dots',
    desc: 'Three bouncing dots',
    preview: (
      <span className="flex gap-1">
        {[0, 1, 2].map(i => (
          <span key={i} className="w-1 h-1 rounded-full bg-current animate-bounce" style={{ animationDelay: `${i * 120}ms` }} />
        ))}
      </span>
    ),
  },
  {
    id: 'ellipsis',
    label: 'Ellipsis',
    desc: 'Dots fading in sequence',
    preview: (
      <span className="flex gap-1">
        {[0, 1, 2].map(i => (
          <span key={i} className="w-1 h-1 rounded-full bg-current animate-pulse" style={{ animationDelay: `${i * 180}ms` }} />
        ))}
      </span>
    ),
  },
  {
    id: 'orbit',
    label: 'Orbit',
    desc: 'Ring orbiting a core',
    preview: (
      <span className="relative flex h-3 w-3 items-center justify-center">
        <span className="absolute inset-0 rounded-full border border-dashed border-current animate-spin" />
        <span className="h-1 w-1 rounded-full bg-current" />
      </span>
    ),
  },
  {
    id: 'flip',
    label: 'Flip',
    desc: 'A small tile flipping',
    preview: <span className="h-2.5 w-2.5 rounded-sm bg-current animate-spin" style={{ animationDuration: '1.4s' }} />,
  },
];

const FONTS: { id: FontChoice; label: string; desc: string; sample: React.ReactNode }[] = [
  { id: 'dm-sans', label: 'DM Sans', desc: 'The current UI font', sample: <span style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}>Aa 123</span> },
  { id: 'inter', label: 'Inter', desc: 'Neutral and very legible', sample: <span style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>Aa 123</span> },
  { id: 'system', label: 'System', desc: 'Your phone’s default font', sample: <span style={{ fontFamily: 'ui-sans-serif, system-ui, sans-serif' }}>Aa 123</span> },
  { id: 'serif', label: 'Serif', desc: 'Georgia-style serif', sample: <span style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>Aa 123</span> },
  { id: 'mono', label: 'Mono', desc: 'JetBrains Mono, terminal style', sample: <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>Aa 123</span> },
];

const Row: React.FC<{ selected: boolean; onClick: () => void; children: React.ReactNode; preview?: React.ReactNode }> = ({ selected, onClick, children, preview }) => (
  <button
    onClick={onClick}
    className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors"
    style={{
      background: selected ? 'rgba(168, 85, 247, 0.12)' : 'transparent',
      border: `1px solid ${selected ? 'rgba(168, 85, 247, 0.55)' : 'var(--gia-border)'}`,
    }}
  >
    {preview && <span className="shrink-0 w-5 flex justify-center" style={{ color: selected ? '#c084fc' : 'var(--gia-muted)' }}>{preview}</span>}
    <span className="flex-1 min-w-0">
      <span className="block text-[13px] font-medium" style={{ color: 'var(--gia-text)' }}>{children}</span>
    </span>
    {selected && <Check size={14} style={{ color: '#c084fc' }} />}
  </button>
);

export const AppearancePage: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const workingIndicator = useGiaStore(s => s.workingIndicator);
  const setWorkingIndicator = useGiaStore(s => s.setWorkingIndicator);
  const fontFamily = useGiaStore(s => s.fontFamily);
  const setFontFamily = useGiaStore(s => s.setFontFamily);

  return (
    <div className="flex flex-col h-full overflow-y-auto" style={{ background: 'var(--gia-bg)', padding: '20px 16px', gap: '16px' }}>
      <SubPageHeader title="Appearance" onBack={onBack} />

      <div className="px-3 py-3 rounded-xl text-xs leading-relaxed" style={{ background: 'rgba(168, 85, 247, 0.08)', border: '1px solid rgba(168, 85, 247, 0.16)', color: 'var(--gia-muted)' }}>
        Choose how GIA shows that it is working, and which typeface the interface uses. These apply everywhere in the app, not just chat.
      </div>

      <div className="flex items-center gap-2 px-1">
        <Activity size={14} style={{ color: '#a855f7' }} />
        <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--gia-muted)' }}>Working indicator</span>
      </div>
      <div className="px-3 py-2 rounded-xl flex flex-col gap-1" style={{ background: 'var(--gia-surface-2)', border: '1px solid var(--gia-border)' }}>
        {INDICATORS.map(item => (
          <Row
            key={item.id}
            selected={workingIndicator === item.id}
            onClick={() => setWorkingIndicator(item.id)}
            preview={item.preview}
          >
            <span className="font-medium">{item.label}</span>
            <span className="block text-[11px]" style={{ color: 'var(--gia-muted-2)' }}>{item.desc}</span>
          </Row>
        ))}
      </div>

      <div className="flex items-center gap-2 px-1 mt-1">
        <Type size={14} style={{ color: '#a855f7' }} />
        <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--gia-muted)' }}>Font</span>
      </div>
      <div className="px-3 py-2 rounded-xl flex flex-col gap-1" style={{ background: 'var(--gia-surface-2)', border: '1px solid var(--gia-border)' }}>
        {FONTS.map(item => (
          <Row
            key={item.id}
            selected={fontFamily === item.id}
            onClick={() => setFontFamily(item.id)}
            preview={item.sample}
          >
            <span className="font-medium">{item.label}</span>
            <span className="block text-[11px]" style={{ color: 'var(--gia-muted-2)' }}>{item.desc}</span>
          </Row>
        ))}
      </div>
    </div>
  );
};

export default AppearancePage;