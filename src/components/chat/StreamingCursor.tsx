import type { ThinkingPhase } from '../ThinkingStatus';
import { WorkingIndicator } from './WorkingIndicator';

/**
 * A caret that stays put. The status beside it is the current tool or phase
 * and does not rotate through joke lines. The animation style is user-chosen
 * in Settings → Appearance.
 */
export const StreamingCursor: React.FC<{ phase?: ThinkingPhase; currentTool?: string | null }> = ({ phase, currentTool }) => (
  <span className="ml-1 align-middle max-w-full">
    <WorkingIndicator phase={phase} currentTool={currentTool} />
  </span>
);

export default StreamingCursor;
