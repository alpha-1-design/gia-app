/**
 * Whether a generated reply ran locally (nothing left the device) or in the
 * cloud. Ollama and LM Studio are OpenAI-compatible but run on the user's own
 * machine, so their replies must be labelled `on-device` — otherwise a local
 * model is shown with the purple "cloud" badge, which is both wrong and
 * misleading for a local-first app.
 */
const LOCAL_PROVIDERS = new Set(['local-llm', 'ollama', 'lmstudio']);

export function messageSourceForProvider(provider?: string): 'on-device' | 'cloud' {
  return provider && LOCAL_PROVIDERS.has(provider) ? 'on-device' : 'cloud';
}
