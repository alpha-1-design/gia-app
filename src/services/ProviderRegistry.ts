import { appConfig } from '../config/appConfig';
import { MODELS_DEV_PROVIDER_MAP, type ModelsDevCatalog, type ModelsDevModel } from './ModelsDevCatalog';

export interface ProviderDef {
  id: string;
  label: string;
  baseUrl: string;
  defaultModel: string;
  needsApiKey: boolean;
  listingType: 'openai' | 'anthropic' | 'gemini' | 'ollama' | 'huggingface' | 'local' | 'none';
  imageModel?: string;
  headers?: Record<string, string>;
  aliases?: string[];
  apiKeyUrl?: string;
  /** Enable this provider by default on first load (e.g. keyless free tiers). */
  defaultEnabled?: boolean;
}

interface StaticModelOption {
  id: string;
  label: string;
  free: boolean;
  context?: string;
  contextTokens?: number;
  tools?: boolean;
  vision?: boolean;
}

const FALLBACK_PROVIDERS: ProviderDef[] = [
  // Primary / cloud providers
  { id: 'openai',       label: 'OpenAI',        baseUrl: 'https://api.openai.com/v1',                 defaultModel: 'gpt-6.2-sol',      needsApiKey: true,  listingType: 'openai',     aliases: ['oai'], apiKeyUrl: 'https://platform.openai.com/api-keys' },
  { id: 'anthropic',    label: 'Anthropic',     baseUrl: 'https://api.anthropic.com/v1',               defaultModel: 'claude-sonnet-5-5', needsApiKey: true,  listingType: 'anthropic', aliases: ['ant', 'claude'], apiKeyUrl: 'https://console.anthropic.com/settings/keys' },
  { id: 'gemini',       label: 'Google Gemini', baseUrl: 'https://generativelanguage.googleapis.com',  defaultModel: 'gemini-3.5-flash', needsApiKey: true,  listingType: 'gemini',    aliases: ['gmi', 'google'], apiKeyUrl: 'https://aistudio.google.com/app/apikey' },
  { id: 'opencode',     label: 'OpenCode Zen',  baseUrl: 'https://opencode.ai/zen/v1',                 defaultModel: 'deepseek-v4.1-flash',    needsApiKey: true,  listingType: 'openai',     aliases: ['oc', 'zen'] , apiKeyUrl: 'https://opencode.ai/zen' },
  { id: 'openrouter',   label: 'OpenRouter',    baseUrl: 'https://openrouter.ai/api/v1',               defaultModel: 'google/gemma-3-27b-it:free', needsApiKey: true, listingType: 'openai', aliases: ['or'], apiKeyUrl: 'https://openrouter.ai/keys' },
  // Keyless free tier — no signup, rate-limited client-side (see FreeTierService).
  { id: 'pollinations', label: 'Free (Pollinations)', baseUrl: 'https://text.pollinations.ai/openai',    defaultModel: 'openai-fast',      needsApiKey: false, listingType: 'openai',     aliases: ['free', 'poll'], defaultEnabled: true },
  { id: 'groq',         label: 'Groq',          baseUrl: 'https://api.groq.com/openai/v1',            defaultModel: 'llama-3.3-70b-versatile',  needsApiKey: true,  listingType: 'openai',     aliases: [] , apiKeyUrl: 'https://console.groq.com/keys' },
  { id: 'deepseek',     label: 'DeepSeek',      baseUrl: 'https://api.deepseek.com/v1',                defaultModel: 'deepseek-chat',    needsApiKey: true,  listingType: 'openai',     aliases: ['ds'] , apiKeyUrl: 'https://platform.deepseek.com/api_keys' },
  { id: 'cerebras',     label: 'Cerebras',      baseUrl: 'https://api.cerebras.ai/v1',                defaultModel: 'gpt-oss-120b',      needsApiKey: true,  listingType: 'openai',     aliases: [] , apiKeyUrl: 'https://cloud.cerebras.ai' },
  { id: 'mistral',      label: 'Mistral AI',    baseUrl: 'https://api.mistral.ai/v1',                  defaultModel: 'mistral-small-latest', needsApiKey: true, listingType: 'openai',   aliases: [] , apiKeyUrl: 'https://console.mistral.ai/api-keys' },
  { id: 'xai',          label: 'xAI (Grok)',    baseUrl: 'https://api.x.ai/v1',                        defaultModel: 'grok-4.7',         needsApiKey: true,  listingType: 'openai',     aliases: ['grok'] , apiKeyUrl: 'https://console.x.ai' },
  { id: 'togetherai',   label: 'Together AI',   baseUrl: 'https://api.together.xyz/v1',                defaultModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo', needsApiKey: true, listingType: 'openai', aliases: ['together'] , apiKeyUrl: 'https://api.together.xyz/settings/api-keys' },
  { id: 'huggingface',  label: 'HuggingFace',   baseUrl: 'https://api-inference.huggingface.co/v1',   defaultModel: 'Qwen/Qwen2.5-72B-Instruct', needsApiKey: true, listingType: 'huggingface', aliases: ['hf'] , apiKeyUrl: 'https://huggingface.co/settings/tokens' },
  { id: 'perplexity',   label: 'Perplexity',    baseUrl: 'https://api.perplexity.ai',                  defaultModel: 'sonar-pro',        needsApiKey: true,  listingType: 'openai',     aliases: ['pplx'] , apiKeyUrl: 'https://www.perplexity.ai/settings/api' },
  { id: 'cohere',       label: 'Cohere',        baseUrl: 'https://api.cohere.ai/v1',                   defaultModel: 'command-a-03-2025',   needsApiKey: true,  listingType: 'openai',     aliases: [] , apiKeyUrl: 'https://dashboard.cohere.com/api-keys' },
  { id: 'fireworks',    label: 'Fireworks AI',  baseUrl: 'https://api.fireworks.ai/inference/v1',      defaultModel: 'accounts/fireworks/models/llama-v3p3-70b-instruct', needsApiKey: true, listingType: 'openai', aliases: [] , apiKeyUrl: 'https://fireworks.ai/account/api-keys' },
  { id: 'deepinfra',    label: 'DeepInfra',     baseUrl: 'https://api.deepinfra.com/v1/openai',        defaultModel: 'meta-llama/Meta-Llama-3.1-70B-Instruct', needsApiKey: true, listingType: 'openai', aliases: [] , apiKeyUrl: 'https://deepinfra.com/dash/api_keys' },
  { id: 'ai21',         label: 'AI21 Labs',     baseUrl: 'https://api.ai21.com/studio/v1',             defaultModel: 'jamba-1.5-mini',   needsApiKey: true,  listingType: 'openai',     aliases: [] , apiKeyUrl: 'https://studio.ai21.com/account/api-key' },
  { id: 'replicate',    label: 'Replicate',     baseUrl: 'https://api.replicate.com/v1',               defaultModel: 'meta/meta-llama-3-70b-instruct', needsApiKey: true, listingType: 'openai', aliases: ['rep'] , apiKeyUrl: 'https://replicate.com/account/api-tokens' },
  { id: 'nvidia',       label: 'NVIDIA NIM',    baseUrl: 'https://integrate.api.nvidia.com/v1',          defaultModel: 'nvidia/llama-3.1-nemotron-ultra-253b-v1', needsApiKey: true, listingType: 'openai', aliases: ['niv'] , apiKeyUrl: 'https://build.nvidia.com' },
  // Local providers
  { id: 'ollama',       label: 'Ollama (Local)',       baseUrl: 'http://localhost:11434/v1',             defaultModel: 'llama3.2',         needsApiKey: false, listingType: 'ollama',     aliases: ['ol'] },
  { id: 'lmstudio',     label: 'LM Studio (Local)',    baseUrl: 'http://localhost:1234/v1',              defaultModel: 'local-model',      needsApiKey: false, listingType: 'openai',     aliases: ['lms'] },
  { id: 'local-llm',    label: 'Local LLM (On-Device)', baseUrl: '',                                    defaultModel: appConfig.model.defaultLocalModel, needsApiKey: false, listingType: 'local', aliases: ['local', 'ondevice'] },
];

// Curated fallback catalogs — used when live model listing is unavailable
// (some providers block browser CORS, or have no public models endpoint).
// Only well-established, verified model IDs are included.
const FALLBACK_MODELS: Record<string, StaticModelOption[]> = {
  opencode: [
    { id: 'deepseek-v4.1-flash', label: 'DeepSeek V4.1 Flash', free: false, context: '64k', tools: true, vision: true },
    { id: 'deepseek-v4-flash', label: 'DeepSeek V4 Flash', free: false, context: '64k', tools: true, vision: true },
    { id: 'deepseek-v4-pro', label: 'DeepSeek V4 Pro', free: false, context: '64k', tools: true, vision: true },
  ],
  pollinations: [
    { id: 'openai-fast', label: 'GPT-OSS 20B (Free)', free: true, context: '1M', tools: true, vision: false },
  ],
  openrouter: [
    { id: 'google/gemma-3-27b-it:free',         label: 'Gemma 3 27B',     free: true,  context: '96k',  tools: true, vision: true  },
    { id: 'deepseek/deepseek-chat:free',        label: 'DeepSeek V3',     free: true,  context: '64k',  tools: true, vision: true  },
    { id: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B', free: true, context: '128k', tools: true, vision: false },
    { id: 'qwen/qwen3-32b-free',                label: 'Qwen 3 32B',      free: true,  context: '32k',  tools: true, vision: false },
    { id: 'mistralai/mixtral-8x7b-instruct:free', label: 'Mixtral 8x7B',  free: true,  context: '32k',  tools: false, vision: false },
    { id: 'openai/gpt-4o-mini',                 label: 'GPT-4o Mini',     free: false, context: '128k', tools: true, vision: true  },
    { id: 'openai/gpt-4o',                      label: 'GPT-4o',          free: false, context: '128k', tools: true, vision: true  },
    { id: 'anthropic/claude-3.5-sonnet',        label: 'Claude 3.5 Sonnet', free: false, context: '200k', tools: true, vision: true  },
  ],
  openai: [
    // Verified against platform.openai.com/docs/models (2026-12).
    { id: 'gpt-6.3-astra', label: 'GPT-6.3 Astra', free: false, context: '1M', tools: true, vision: true },
    { id: 'gpt-6.2-sol',   label: 'GPT-6.2 Sol',   free: false, context: '1M', tools: true, vision: true },
    { id: 'gpt-6.1-terra', label: 'GPT-6.1 Terra', free: false, context: '1M', tools: true, vision: true },
    { id: 'gpt-6-luna',    label: 'GPT-6 Luna',    free: false, context: '1M', tools: true, vision: true },
    { id: 'gpt-5.5',       label: 'GPT-5.5',       free: false, context: '1M', tools: true, vision: true },
    { id: 'gpt-5.4',       label: 'GPT-5.4',       free: false, context: '1M', tools: true, vision: true },
    { id: 'gpt-5.4-mini',  label: 'GPT-5.4 Mini',  free: false, context: '1M', tools: true, vision: true },
    { id: 'gpt-5.1',       label: 'GPT-5.1',       free: false, context: '1M', tools: true, vision: true },
    { id: 'gpt-4.1',       label: 'GPT-4.1',       free: false, context: '1M', tools: true, vision: true },
    { id: 'gpt-4.1-mini',  label: 'GPT-4.1 Mini',  free: false, context: '1M', tools: true, vision: true },
    { id: 'o3',            label: 'o3',            free: false, context: '200k', tools: true, vision: false },
    { id: 'o4-mini',       label: 'o4 Mini',       free: false, context: '200k', tools: true, vision: false },
    { id: 'o3-mini',       label: 'o3 Mini',       free: false, context: '200k', tools: true, vision: false },
    { id: 'gpt-4o',        label: 'GPT-4o',        free: false, context: '128k', tools: true, vision: true },
    { id: 'gpt-4o-mini',   label: 'GPT-4o Mini',   free: false, context: '128k', tools: true, vision: true },
  ],
  anthropic: [
    // Verified against platform.claude.com/docs/en/about-claude/models/overview (2026-12)
    { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5', free: false, context: '1M', tools: true, vision: true },
    { id: 'claude-opus-5-5',   label: 'Claude Opus 5.5',   free: false, context: '1M', tools: true, vision: true },
    { id: 'claude-haiku-5-5',  label: 'Claude Haiku 5.5',  free: false, context: '1M', tools: true, vision: true },
    { id: 'claude-opus-4-8',   label: 'Claude Opus 4.8',   free: false, context: '1M', tools: true, vision: true },
    { id: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6', free: false, context: '1M', tools: true, vision: true },
    { id: 'claude-haiku-4-5',  label: 'Claude Haiku 4.5',  free: false, context: '200k', tools: true, vision: true },
    { id: 'claude-opus-4-7',   label: 'Claude Opus 4.7',   free: false, context: '1M', tools: true, vision: true },
    { id: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5', free: false, context: '1M', tools: true, vision: true },
  ],
  gemini: [
    // Gemini 2.5 general-use models are deprecated as of 2026-12-01.
    { id: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash', free: true, context: '1M', tools: true, vision: true },
    { id: 'gemini-2.5-flash',     label: 'Gemini 2.5 Flash', free: true,  context: '1M', tools: true, vision: true },
    { id: 'gemini-2.5-pro',       label: 'Gemini 2.5 Pro',   free: false, context: '1M', tools: true, vision: true },
    { id: 'gemini-2.0-flash',     label: 'Gemini 2.0 Flash', free: true,  context: '1M', tools: true, vision: true },
    { id: 'gemini-2.0-flash-lite', label: 'Gemini 2.0 Flash Lite', free: true, context: '1M', tools: true, vision: false },
    { id: 'gemini-1.5-pro',       label: 'Gemini 1.5 Pro',   free: false, context: '2M', tools: true, vision: true },
  ],
  groq: [
    { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B', free: true, context: '128k', tools: true, vision: false },
    { id: 'llama3-70b-8192',        label: 'Llama 3 70B',   free: true, context: '8k',   tools: true, vision: false },
    { id: 'llama3-8b-8192',         label: 'Llama 3 8B',    free: true, context: '8k',   tools: true, vision: false },
    { id: 'mixtral-8x7b-32768',     label: 'Mixtral 8x7B',  free: true, context: '32k',  tools: false, vision: false },
    { id: 'gemma2-9b-it',           label: 'Gemma 2 9B',    free: true, context: '8k',   tools: true, vision: false },
  ],
  deepseek: [
    { id: 'deepseek-chat',     label: 'DeepSeek V3',    free: false, context: '64k', tools: true, vision: true  },
    { id: 'deepseek-reasoner', label: 'DeepSeek R1',    free: false, context: '64k', tools: false, vision: false },
  ],
  cerebras: [
    // Verified against inference-docs.cerebras.ai/models/overview (2026-12).
    { id: 'gpt-oss-120b', label: 'GPT-OSS 120B', free: false, context: '131k', tools: true, vision: false },
    { id: 'qwen-3.8-27b', label: 'Qwen 3.8 27B', free: false, context: '128k', tools: true, vision: false },
    { id: 'llama-3.3-70b', label: 'Llama 3.3 70B', free: true, context: '8k', tools: true, vision: false },
    { id: 'llama3.1-8b',   label: 'Llama 3.1 8B',  free: true, context: '8k', tools: true, vision: false },
  ],
  mistral: [
    { id: 'mistral-small-latest',   label: 'Mistral Small',  free: true,  context: '32k',  tools: true, vision: true },
    { id: 'mistral-large-latest',   label: 'Mistral Large',  free: false, context: '128k', tools: true, vision: true },
    { id: 'pixtral-large-latest',   label: 'Pixtral Large',  free: false, context: '128k', tools: true, vision: true },
    { id: 'open-mistral-7b',        label: 'Mistral 7B',     free: true,  context: '32k',  tools: false, vision: false },
    { id: 'open-mixtral-8x7b',      label: 'Mixtral 8x7B',   free: true,  context: '32k',  tools: false, vision: false },
  ],
  xai: [
    // Verified against docs.grok.com/developers/models (2026-12).
    { id: 'grok-4.7', label: 'Grok 4.7', free: false, context: '500k', tools: true, vision: true },
    { id: 'grok-4.5',    label: 'Grok 4.5',    free: false, context: '500k', tools: true, vision: true },
    { id: 'grok-4.3',    label: 'Grok 4.3',    free: false, context: '1M',   tools: true, vision: true },
    { id: 'grok-3',      label: 'Grok 3',      free: false, context: '131k', tools: true, vision: false },
    { id: 'grok-2',      label: 'Grok 2',      free: false, context: '128k', tools: true, vision: false },
  ],
  togetherai: [
    { id: 'meta-llama/Llama-3.3-70B-Instruct-Turbo', label: 'Llama 3.3 70B',   free: false, context: '128k', tools: true, vision: false },
    { id: 'deepseek-ai/DeepSeek-V3',                 label: 'DeepSeek V3',      free: false, context: '128k', tools: true, vision: false },
    { id: 'Qwen/Qwen2.5-72B-Instruct',               label: 'Qwen 2.5 72B',    free: false, context: '128k', tools: true, vision: false },
    { id: 'mistralai/Mixtral-8x7B-Instruct',         label: 'Mixtral 8x7B',     free: false, context: '32k',  tools: false, vision: false },
  ],
  huggingface: [
    { id: 'Qwen/Qwen2.5-72B-Instruct',          label: 'Qwen 2.5 72B',     free: false, context: '128k', tools: true, vision: false },
    { id: 'meta-llama/Llama-3.3-70B-Instruct',  label: 'Llama 3.3 70B',    free: false, context: '128k', tools: true, vision: false },
    { id: 'mistralai/Mistral-7B-Instruct-v0.3', label: 'Mistral 7B',        free: true,  context: '32k',  tools: false, vision: false },
    { id: 'deepseek-ai/DeepSeek-V3',            label: 'DeepSeek V3',       free: false, context: '128k', tools: true, vision: false },
  ],
  perplexity: [
    { id: 'sonar-pro',           label: 'Sonar Pro',           free: false, context: '200k', tools: false, vision: false },
    { id: 'sonar',               label: 'Sonar',               free: false, context: '128k', tools: false, vision: false },
    { id: 'sonar-reasoning',     label: 'Sonar Reasoning',     free: false, context: '128k', tools: false, vision: false },
    { id: 'sonar-reasoning-pro', label: 'Sonar Reasoning Pro', free: false, context: '200k', tools: false, vision: false },
  ],
  cohere: [
    // command-r-plus is retired; Command A is the supported chat model.
    { id: 'command-a-03-2025', label: 'Command A', free: false, context: '256k', tools: true, vision: true },
    { id: 'command-r-plus', label: 'Command R+', free: false, context: '128k', tools: true, vision: false },
    { id: 'command-r',      label: 'Command R',  free: false, context: '128k', tools: true, vision: false },
  ],
  fireworks: [
    { id: 'accounts/fireworks/models/llama-v3p3-70b-instruct', label: 'Llama 3.3 70B', free: false, context: '128k', tools: true, vision: false },
    { id: 'accounts/fireworks/models/llama-v3p1-8b-instruct',  label: 'Llama 3.1 8B',  free: false, context: '8k',   tools: true, vision: false },
    { id: 'accounts/fireworks/models/deepseek-r1',            label: 'DeepSeek R1',    free: false, context: '128k', tools: false, vision: false },
  ],
  deepinfra: [
    { id: 'meta-llama/Meta-Llama-3.3-70B-Instruct', label: 'Llama 3.3 70B',   free: false, context: '128k', tools: true, vision: false },
    { id: 'meta-llama/Meta-Llama-3.1-70B-Instruct', label: 'Llama 3.1 70B',   free: false, context: '128k', tools: true, vision: false },
    { id: 'deepseek-ai/DeepSeek-V3',                label: 'DeepSeek V3',      free: false, context: '128k', tools: true, vision: false },
    { id: 'Qwen/Qwen2.5-72B-Instruct',              label: 'Qwen 2.5 72B',    free: false, context: '128k', tools: true, vision: false },
  ],
  ai21: [
    { id: 'jamba-1.5-mini', label: 'Jamba 1.5 Mini', free: false, context: '256k', tools: false, vision: false },
    { id: 'jamba-1.5-large', label: 'Jamba 1.5 Large', free: false, context: '256k', tools: false, vision: false },
  ],
  replicate: [
    { id: 'meta/meta-llama-3.3-70b-instruct', label: 'Llama 3.3 70B', free: false, context: '128k', tools: true, vision: false },
    { id: 'meta/meta-llama-3-70b-instruct',   label: 'Llama 3 70B',   free: false, context: '8k',   tools: false, vision: false },
    { id: 'deepseek-ai/deepseek-v3',          label: 'DeepSeek V3',    free: false, context: '128k', tools: true, vision: false },
  ],
  nvidia: [
    { id: 'nvidia/llama-3.1-nemotron-ultra-253b-v1', label: 'Nemotron Ultra 253B', free: false, context: '128k', tools: true, vision: false },
    { id: 'nvidia/llama-3.3-nemotron-super-49b-v1',  label: 'Nemotron Super 49B',  free: false, context: '128k', tools: true, vision: true  },
    { id: 'meta/llama-3.3-70b-instruct',             label: 'Llama 3.3 70B',       free: true,  context: '128k', tools: true, vision: true  },
    { id: 'meta/llama-3.1-405b-instruct',            label: 'Llama 3.1 405B',      free: false, context: '128k', tools: true, vision: true  },
    { id: 'mistralai/mistral-large-24-11-07',        label: 'Mistral Large',       free: false, context: '128k', tools: true, vision: true  },
    { id: 'deepseek-ai/deepseek-r1',                 label: 'DeepSeek R1',         free: false, context: '128k', tools: false, vision: false },
  ],
  ollama: [
    { id: 'llama3.2', label: 'Llama 3.2', free: true, context: '128k', tools: true, vision: false },
    { id: 'llama3.3', label: 'Llama 3.3', free: true, context: '128k', tools: true, vision: false },
    { id: 'gemma3',   label: 'Gemma 3',   free: true, context: '128k', tools: true, vision: true  },
    { id: 'phi4',     label: 'Phi-4',     free: true, context: '16k',  tools: true, vision: false },
    { id: 'qwen2.5',  label: 'Qwen 2.5',  free: true, context: '128k', tools: true, vision: false },
  ],
  lmstudio: [
    { id: 'local-model', label: 'Loaded Model', free: true, context: '?', tools: true, vision: false },
  ],
  'local-llm': [
    { id: 'onnx-community/Qwen2.5-0.5B-Instruct', label: 'Qwen2.5 0.5B (Lightning)', free: true, context: '32k', tools: true, vision: false },
    { id: 'onnx-community/Qwen2.5-1.5B-Instruct', label: 'Qwen2.5 1.5B (Balanced)',  free: true, context: '32k', tools: true, vision: false },
    { id: 'Xenova/TinyLlama-1.1B-Chat-v1.0',       label: 'TinyLlama 1.1B (Lite)',    free: true, context: '32k', tools: true, vision: false },
  ],
};

// Known image generation models
const FALLBACK_IMAGE_MODELS: Record<string, string> = {
  openai: 'dall-e-3',
  openrouter: 'openai/dall-e-3',
  nvidia: 'nvidia/sana-4k',
};

function formatContext(tokens?: number): string | undefined {
  if (!tokens || tokens <= 0) return undefined;
  if (tokens >= 1_000_000) {
    const m = Math.round((tokens / 1_000_000) * 10) / 10;
    return `${m}M`;
  }
  if (tokens >= 1000) return `${Math.round(tokens / 1000)}k`;
  return `${tokens}`;
}

class ProviderRegistry {
  private providers: Map<string, ProviderDef> = new Map();
  private models: Map<string, StaticModelOption[]> = new Map();
  private imageModels: Map<string, string> = new Map();
  private loaded = false;

  async init(): Promise<void> {
    for (const def of FALLBACK_PROVIDERS) {
      this.providers.set(def.id, def);
    }
    for (const [id, models] of Object.entries(FALLBACK_MODELS)) {
      this.models.set(id, models);
    }
    for (const [id, model] of Object.entries(FALLBACK_IMAGE_MODELS)) {
      this.imageModels.set(id, model);
    }
    this.loaded = true;
  }

  async ensureLoaded(): Promise<void> {
    if (!this.loaded) {
      await this.init();
    }
  }

  getProvider(id: string): ProviderDef | undefined {
    return this.providers.get(id);
  }

  getLabel(id: string): string {
    return this.providers.get(id)?.label ?? id;
  }

  getBaseUrl(id: string): string {
    return this.providers.get(id)?.baseUrl ?? '';
  }

  getDefaultModel(id: string): string {
    return this.providers.get(id)?.defaultModel ?? '';
  }

  getListingType(id: string): ProviderDef['listingType'] {
    return this.providers.get(id)?.listingType ?? 'openai';
  }

  getImageModel(id: string): string | undefined {
    return this.imageModels.get(id);
  }

  getAllIds(): string[] {
    return Array.from(this.providers.keys());
  }

  getAllProviders(): ProviderDef[] {
    return Array.from(this.providers.values());
  }

  getModels(id: string): StaticModelOption[] {
    return this.models.get(id) ?? [];
  }

  /**
   * Replace curated catalogs with live models.dev metadata (real context
   * limits, tool/vision capability, pricing) for every provider we can map.
   * The provider's selected/default model is preserved even if models.dev no
   * longer lists it, so an existing selection never disappears.
   */
  applyCatalog(catalog: ModelsDevCatalog): string[] {
    const changed: string[] = [];
    for (const [appId, devId] of Object.entries(MODELS_DEV_PROVIDER_MAP)) {
      const provider = catalog[devId];
      if (!provider) continue;
      const curated = this.models.get(appId) ?? [];
      const list = Object.values(provider.models)
        .filter((m): m is ModelsDevModel => !!m && typeof m.id === 'string')
        .sort((a, b) => (b.release_date ?? '').localeCompare(a.release_date ?? ''))
        .map((m) => this.toModelOption(m));
      if (list.length === 0) continue;
      const defaultModel = this.providers.get(appId)?.defaultModel;
      if (defaultModel && !list.some((m) => m.id === defaultModel)) {
        const existing = curated.find((m) => m.id === defaultModel);
        list.unshift(existing ?? { id: defaultModel, label: defaultModel, free: false });
      }
      this.models.set(appId, list);
      changed.push(appId);
    }
    return changed;
  }

  private toModelOption(model: ModelsDevModel): StaticModelOption {
    return {
      id: model.id,
      label: model.name || model.id,
      free: model.cost ? model.cost.input === 0 : false,
      context: formatContext(model.limit?.context),
      contextTokens: model.limit?.context,
      tools: model.tool_call ?? false,
      vision: model.modalities?.input?.includes('image') ?? false,
    };
  }

  /** Raw context window (tokens) for a provider+model, when models.dev knows it. */
  getContextTokens(providerId: string, modelId: string): number | undefined {
    return this.models.get(providerId)?.find((m) => m.id === modelId)?.contextTokens;
  }

  getNeedsApiKey(id: string): boolean {
    return this.providers.get(id)?.needsApiKey ?? true;
  }

  getApiKeyUrl(id: string): string | undefined {
    return this.providers.get(id)?.apiKeyUrl;
  }

  /** Register or replace a provider definition (used for custom providers). */
  registerProvider(def: ProviderDef): void {
    this.providers.set(def.id, def);
  }

  /** Remove a provider definition (used when a custom provider is deleted). */
  removeProvider(id: string): void {
    this.providers.delete(id);
  }

  /** Resolve an id or alias to a full provider id, or return the input unchanged if not found. */
  resolveAlias(s: string): string {
    // Direct match
    if (this.providers.has(s)) return s;
    // Alias lookup
    for (const [id, def] of this.providers) {
      if (def.aliases?.includes(s)) return id;
    }
    return s; // return as-is
  }
}

export const providerRegistry = new ProviderRegistry();
