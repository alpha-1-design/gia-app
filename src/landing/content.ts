export const REPO = 'https://github.com/alpha-1-design/gia-app';
export const APK_URL = `${REPO}/releases/latest/download/app-release.apk`;
export const RELEASES_URL = `${REPO}/releases/latest`;
export const ISSUES_URL = `${REPO}/issues`;
export const COWORK_RELEASES_URL = 'https://github.com/alpha-1-design/gia-cowork/releases/latest';
export const COWORK_REPO = 'https://github.com/alpha-1-design/gia-cowork';

export const CERT_SHA256 = '4F9978FEFE74AE1A3FDD030E8F8255083CC1D558029CAE48FED618B8F5204604';
export const CERT_SHA256_FORMATTED = (CERT_SHA256.match(/.{2}/g) ?? []).join(':');

export const TOOL_COUNT_FLOOR = 230;

export interface ProviderEntry {
  label: string;
  name: string;
  local: boolean;
}

export const PROVIDERS: ProviderEntry[] = [
  { label: 'OpenAI', name: 'OpenAI', local: false },
  { label: 'Anthropic', name: 'Anthropic', local: false },
  { label: 'Google Gemini', name: 'Google Gemini', local: false },
  { label: 'OpenCode Zen', name: 'OpenCode Zen', local: false },
  { label: 'OpenRouter', name: 'OpenRouter', local: false },
  { label: 'Free (Pollinations)', name: 'Pollinations', local: false },
  { label: 'Groq', name: 'Groq', local: false },
  { label: 'DeepSeek', name: 'DeepSeek', local: false },
  { label: 'Cerebras', name: 'Cerebras', local: false },
  { label: 'Mistral AI', name: 'Mistral', local: false },
  { label: 'xAI (Grok)', name: 'xAI', local: false },
  { label: 'Together AI', name: 'Together', local: false },
  { label: 'HuggingFace', name: 'Hugging Face', local: false },
  { label: 'Perplexity', name: 'Perplexity', local: false },
  { label: 'Cohere', name: 'Cohere', local: false },
  { label: 'Fireworks AI', name: 'Fireworks', local: false },
  { label: 'DeepInfra', name: 'DeepInfra', local: false },
  { label: 'AI21 Labs', name: 'AI21', local: false },
  { label: 'Replicate', name: 'Replicate', local: false },
  { label: 'NVIDIA NIM', name: 'NVIDIA NIM', local: false },
  { label: 'Ollama (Local)', name: 'Ollama', local: true },
  { label: 'LM Studio (Local)', name: 'LM Studio', local: true },
  { label: 'Local LLM (On-Device)', name: 'On-device model', local: true },
];

export const MODULE_NAMES = ['Chat', 'Build', 'Exam', 'Analyst', 'Writer', 'Planner', 'Agents', 'Autonomy', 'Settings'] as const;

export interface TimelineStep {
  id: string;
  title: string;
  from: number;
  to: number;
  text: string;
  file: string;
}

export const TIMELINE_DOMAIN = 8;

export const TIMELINE: TimelineStep[] = [
  {
    id: 'ask',
    title: 'You ask',
    from: 0,
    to: 0.5,
    text: 'Type, or speak and let Android turn it into text. Attach a photo or a file if it helps.',
    file: 'src/hooks/useChatGeneration.ts',
  },
  {
    id: 'context',
    title: 'It gathers context',
    from: 0.5,
    to: 1,
    text: 'GIA builds the system prompt: what it remembers about you, which modules exist, and which tools it may call.',
    file: 'src/services/buildGiaSystem.ts',
  },
  {
    id: 'model',
    title: 'The model answers',
    from: 1,
    to: 3.2,
    text: 'The provider you picked streams its reply as it is written, with reasoning in its own block. Any of 23 providers works, or the model on your phone.',
    file: 'src/services/ProviderRegistry.ts',
  },
  {
    id: 'proposal',
    title: 'It proposes actions',
    from: 3.2,
    to: 3.9,
    text: 'When the reply asks for an action, GIA pulls it out of the stream and shows it as a card marked Proposed. Nothing has run yet.',
    file: 'src/utils/streamParser.ts',
  },
  {
    id: 'decision',
    title: 'You decide',
    from: 3.9,
    to: 6.2,
    text: 'You press Execute or Reject. Reading things, like a web search or a file, runs by itself. Anything that changes something waits for you, unless you switch on Full autonomy.',
    file: 'src/components/InlineToolExecution.tsx',
  },
  {
    id: 'run',
    title: 'It runs on the phone',
    from: 6.2,
    to: 6.9,
    text: 'Native Android code does the work, here the alarm manager and the calendar. Each card goes from Queued to Running to Done, or to Failed with the reason.',
    file: 'src/services/brain/toolRunner.ts',
  },
  {
    id: 'reply',
    title: 'It replies',
    from: 6.9,
    to: 8,
    text: 'The results go back to the model, which writes the answer. One request can loop through up to ten rounds of tools before you get the final answer.',
    file: 'src/services/GiaBrain.ts',
  },
];

export const lerpAurora = (t: number): string => {
  const stops: [number, number, number][] = [
    [34, 211, 238],
    [139, 92, 246],
    [236, 72, 153],
  ];
  const clamped = Math.min(1, Math.max(0, t));
  const scaled = clamped * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(scaled));
  const f = scaled - i;
  const [a, b] = [stops[i], stops[i + 1]];
  const mix = (k: number) => Math.round(a[k] + (b[k] - a[k]) * f);
  return `rgb(${mix(0)}, ${mix(1)}, ${mix(2)})`;
};
