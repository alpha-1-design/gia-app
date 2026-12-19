import { useGiaStore } from '../../store/useGiaStore';
import { TOOL_META } from '../turn/toolMeta';
import { statusLabel, type ThinkingPhase } from '../ThinkingStatus';

export type WorkingIndicatorStyle =
  | 'caret'
  | 'pulse'
  | 'bars'
  | 'spinner'
  | 'dots'
  | 'ellipsis'
  | 'orbit'
  | 'flip';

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
    case 'dots':
      return (
        <span data-indicator="dots" className="flex gap-1" aria-hidden>
          {[0, 1, 2].map(i => (
            <span key={i} className="w-1 h-1 rounded-full bg-current animate-bounce" style={{ animationDelay: `${i * 120}ms` }} />
          ))}
        </span>
      );
    case 'ellipsis':
      return (
        <span data-indicator="ellipsis" className="flex gap-1" aria-hidden>
          {[0, 1, 2].map(i => (
            <span key={i} className="w-1 h-1 rounded-full bg-current animate-pulse" style={{ animationDelay: `${i * 180}ms` }} />
          ))}
        </span>
      );
    case 'orbit':
      return (
        <span data-indicator="orbit" className="relative flex h-3 w-3 items-center justify-center" aria-hidden>
          <span className="absolute inset-0 rounded-full border border-dashed border-current animate-spin" />
          <span className="h-1 w-1 rounded-full bg-current" />
        </span>
      );
    case 'flip':
      return <span data-indicator="flip" className="h-2.5 w-2.5 rounded-sm bg-current animate-spin" style={{ animationDuration: '1.4s' }} aria-hidden />;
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