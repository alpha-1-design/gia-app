import { useGiaStore } from '../../store/useGiaStore';
import { TOOL_META } from '../turn/toolMeta';
import { statusLabel, type ThinkingPhase } from '../ThinkingStatus';

export type WorkingIndicatorStyle = 'caret' | 'pulse' | 'bars' | 'spinner';

const SHIMMER: React.CSSProperties = {
  backgroundImage: 'linear-gradient(90deg, #a1a1aa 0%, #fafafa 45%, #a1a1aa 90%)',
  backgroundSize: '200% 100%',
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  color: 'transparent',
  animation: 'shimmer 2.8s linear infinite',
};

function Icon({ style }: { style: WorkingIndicatorStyle }) {
  switch (style) {
    case 'pulse':
      return <span data-indicator="pulse" className="w-1.5 h-1.5 rounded-full shrink-0 animate-pulse" style={{ background: '#e4e4e7' }} aria-hidden />;
    case 'bars':
      return (
        <span className="flex items-end gap-[2px] h-3" aria-hidden>
          {[0, 1, 2].map(i => (
            <span
              key={i}
              className="w-[3px] rounded-full bg-current animate-pulse" data-indicator="bars"
              style={{ height: `${5 + i * 3}px`, animationDelay: `${i * 130}ms` }}
            />
          ))}
        </span>
      );
    case 'spinner':
      return <span data-indicator="spinner" className="w-3 h-3 rounded-full border-2 border-zinc-400 border-t-transparent animate-spin" aria-hidden />;
    case 'caret':
    default:
      return <span data-indicator="caret" className="stream-cursor" aria-hidden>▋</span>;
  }
}

/**
 * The working/loading indicator. One component, four user-chosen visuals:
 * caret (default), pulsing dot, animated bars, or a spinner. The status text
 * is shared and never rotates through joke lines.
 */
export function WorkingIndicator({
  phase,
  currentTool,
  className = '',
}: {
  phase?: ThinkingPhase;
  currentTool?: string | null;
  className?: string;
}) {
  const indicator = useGiaStore(s => s.workingIndicator);
  const toolLabel = currentTool ? TOOL_META[currentTool]?.label : undefined;
  const text = toolLabel || (phase ? statusLabel(phase) : null);
  return (
    <span className={`inline-flex items-center gap-1.5 min-w-0 ${className}`}>
      <Icon style={indicator} />
      {text && <span className="text-[12px] leading-none truncate" style={SHIMMER}>{text}</span>}
    </span>
  );
}

export default WorkingIndicator;