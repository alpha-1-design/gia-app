import { saveCheckpoint } from './brain/ResilientRelay';
import { friendlyError } from './brain/network';
import { BrainRequest } from './providers/types';
import ProviderMonitor from './ProviderMonitor';

/**
 * Error surface for a generation call.
 *
 * There is deliberately NO automatic model or provider failover. The person
 * chooses the model and provider; if that model fails, the error is surfaced
 * so they can retry or switch manually. Auto-fallback produced silent
 * switches to models/accounts the user never picked, and made it hard to tell
 * a real outage from a routing decision.
 */
class ErrorHandlingService {
  async handleErrors(e: unknown, req: BrainRequest, effectiveProvider: string, finalModel: string, callStart: number, carryOverText: string, iterations: number, history: { role: string; content: string | { type: string; text?: string; source?: { type: string; data: string } }[] }[]): Promise<never> {
    const origError = e as Error;
    const msg = e instanceof Error ? e.message.toLowerCase() : '';
    ProviderMonitor.recordFailure(effectiveProvider, finalModel, msg, Math.round(performance.now() - callStart));

    if (req.checkpointKey) {
      saveCheckpoint({
        key: req.checkpointKey,
        sessionId: req.checkpointKey.split(':')[0],
        messageId: req.checkpointKey.split(':')[1],
        originalPrompt: req.prompt,
        accumulatedText: carryOverText,
        history: history as { role: string; content: string }[],
        failedProvider: effectiveProvider,
        failedModel: finalModel,
        reason: msg,
        attempt: iterations,
        savedAt: Date.now(),
      });
    }

    throw new Error(friendlyError(effectiveProvider, origError));
  }
}

export default new ErrorHandlingService();