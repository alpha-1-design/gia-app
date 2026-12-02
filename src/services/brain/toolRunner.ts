import GiaTools from '../GiaTools';
import { logger } from '../../utils/logger';
import type { ToolResult } from '../tools/types';
import { useProtocolStore } from '../../store/useProtocolStore';
import { useGiaStore } from '../../store/useGiaStore';
import { useSearchActivity } from '../../store/useSearchActivity';
import { ProtocolProposal } from '../../types/protocol';
import { validateToolArgs, toolToProtocolType, toolToImpact } from './toolSchemas';
import { delegateTask } from './subAgent';
import { SubAgentManager } from './SubAgentManager';
import { extractToolCalls, hasTruncatedToolCall, ToolCall } from '../../utils/jsonRepair';
import AnalyticsService from '../AnalyticsService';
import AnalyticsTracker from '../AnalyticsTracker';
import { toolRateLimiter, globalToolLimiter } from '../ToolRateLimiter';
import { isOnDeviceMode, isOnDeviceTool } from '../OfflineMode';
import { ensureGranted, permissionsForTool, PERMISSION_METADATA } from '../PermissionService';
import { useProviderStore } from '../../store/useProviderStore';

/**
 * Default provider for sub-agent delegation: the user's ACTIVE provider, not
 * a hardcoded 'openai'. The old default made every sub-agent fail instantly
 * for anyone whose key was Gemini/Groq/anything-else ("Provider openai is
 * not configured") — a big reason Nexus sub-agents never seemed to run.
 */
function defaultSubAgentProvider(): string {
  const { providers, activeProvider } = useProviderStore.getState();
  if (activeProvider && providers[activeProvider]?.enabled) return activeProvider;
  const firstEnabled = Object.keys(providers).find(id => providers[id]?.enabled);
  return firstEnabled || 'openai';
}

import type { BrainRequest } from '../providers/types';

export interface ExecutionState {
  history: NonNullable<BrainRequest['history']>;
  currentPrompt: string;
  clarificationAttempts: number;
}

type ThoughtFn = (msg: string) => void;

const FALLBACK_HINTS: Record<string, string> = {
  web_search: 'read_url',
  read_url: 'web_search',
  filesystem_read: 'filesystem_write',
  filesystem_write: 'filesystem_read',
  list_files: 'filesystem_read',
  terminal_run: 'Try bash to install needed packages (pip/npm/apt), then retry. Or switch language.',
  image_generation: 'web_search',
  github: 'web_search or read_url',
  search_places: 'web_search',
  browser_navigate: 'read_url',
  zip_project: 'Try filesystem_write as individual files',
  send_sms: 'Try send_whatsapp or send_email as an alternative',
  set_alarm: 'Ask the user to set the alarm manually, or set a reminder via send_email',
  send_whatsapp: 'Try send_sms or send_email instead',
  send_email: 'Try send_whatsapp or send_sms instead',
  make_phone_call: 'Ask the user to place the call manually',
  share: 'Try clipboard instead, or ask the user to share manually',
  clipboard: 'Ask the user to copy/paste manually',
  vibrate: 'Skip vibration and proceed silently',
  screen_brightness: 'Ask the user to adjust brightness manually',
  device_info: 'Ask the user about their device specifications',
  get_contacts: 'Ask the user for the contact details directly',
  open_url: 'Share the URL via clipboard, send_email, or send_whatsapp instead',
};

// Tool results are appended into the conversation and re-sent to the provider on
// every subsequent loop iteration, so an unbounded result (a whole file, a long
// web page, a huge command output) multiplies the token cost of the turn. Cap
// what the model is shown, the way the CLI's Truncate tool does, while keeping
// the full result available to the UI and the tool's own downstream handlers.
const MAX_OBSERVATION_BYTES = 50 * 1024;
const MAX_OBSERVATION_LINES = 2000;

export function truncateObservation(content: string): string {
  const lineCount = content.length === 0 ? 0 : content.split('\n').length;
  if (content.length <= MAX_OBSERVATION_BYTES && lineCount <= MAX_OBSERVATION_LINES) return content;
  let clipped = content.slice(0, MAX_OBSERVATION_BYTES);
  const lines = clipped.split('\n');
  if (lines.length > MAX_OBSERVATION_LINES) clipped = lines.slice(0, MAX_OBSERVATION_LINES).join('\n');
  return `${clipped}\n\n[Output truncated — showing the first ${clipped.length.toLocaleString()} of ${content.length.toLocaleString()} characters. Narrow the request (smaller maxChars/limit/range) or use the relevant read/file tool to inspect just the part you need.]`;
}

const PARALLEL_SAFE_TOOLS = new Set([
  'web_search', 'read_url', 'browser_navigate', 'page_info',
  'filesystem_read', 'list_files',
  'get_environment_info', 'get_user_location', 'search_places',
  'task_read', 'note_read',
  'wikipedia', 'weather', 'define',
  'social_list_platforms', 'social_list_posts', 'social_analytics',
  'social_connect', 'social_disconnect',
  'connector_list', 'connector_test',
  'gateway_list', 'gateway_stats', 'gateway_logs',
  'telegram_status', 'telegram_channel_info', 'telegram_stats',
  'email_list', 'email_read', 'email_search', 'email_status',
  'calendar_list_events', 'calendar_status',
  'messaging_status',
  'bible_verse', 'daily_devotion',
]);

function getIndependentGroups(toolCalls: ToolCall[]): ToolCall[][] {
  const groups: ToolCall[][] = [];
  let currentGroup: ToolCall[] = [];
  let subAgentGroup: ToolCall[] = [];

  for (const call of toolCalls) {
    if (call.id === 'sub_agent_call') {
      subAgentGroup.push(call);
    } else if (call.id === 'request_clarification') {
      if (currentGroup.length > 0) {
        groups.push(currentGroup);
        currentGroup = [];
      }
      groups.push([call]);
    } else if (PARALLEL_SAFE_TOOLS.has(call.id)) {
      if (subAgentGroup.length > 0) {
        groups.push(subAgentGroup);
        subAgentGroup = [];
      }
      currentGroup.push(call);
    } else {
      if (subAgentGroup.length > 0) {
        groups.push(subAgentGroup);
        subAgentGroup = [];
      }
      if (currentGroup.length > 0) {
        groups.push(currentGroup);
        currentGroup = [];
      }
      groups.push([call]);
    }
  }
  if (subAgentGroup.length > 0) groups.push(subAgentGroup);
  if (currentGroup.length > 0) groups.push(currentGroup);
  return groups;
}

/**
 * Hard ceiling for a single tool execution.
 *
 * A tool that never settles (dead socket, native bridge that stops replying,
 * runaway subprocess) used to wedge the whole brain loop: `await
 * tool.execute(...)` had no timeout, so the `while` below never advanced, no
 * observation was ever fed back to the model, and the UI sat in a thinking
 * state until the user navigated away and back. This bounds every attempt.
 */
const TOOL_EXECUTION_TIMEOUT_MS = 120_000;

/**
 * Races a tool call against a timeout and the caller's abort signal. Rejects
 * with a descriptive Error rather than hanging, and leaves the underlying
 * promise abandoned — we cannot cancel an arbitrary tool, but we can stop
 * waiting on it.
 */
function withToolTimeout<T>(
  run: (signal?: AbortSignal) => Promise<T>,
  signal: AbortSignal | undefined,
  timeoutMs: number,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      if (timer !== undefined) clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      fn();
    };

    const timer = setTimeout(() => {
      finish(() => reject(new Error(`Tool did not respond within ${timeoutMs / 1000}s and was abandoned`)));
    }, timeoutMs);

    function onAbort() {
      finish(() => reject(new DOMException('Aborted', 'AbortError')));
    }

    if (signal) {
      if (signal.aborted) { onAbort(); return; }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    run(signal).then(
      value => finish(() => resolve(value)),
      err => finish(() => reject(err)),
    );
  });
}

async function executeSingleTool(
  toolCall: ToolCall,
  state: ExecutionState,
  onThought?: ThoughtFn,
  signal?: AbortSignal,
  sourcesAcc?: string[],
  messageId?: string,
  allowedToolIds?: string[],
): Promise<{ result?: string; observations: string[] }> {
  const observations: string[] = [];

  if (allowedToolIds && !allowedToolIds.includes(toolCall.id)) {
    observations.push(`BLOCKED: ${toolCall.id} is not available to this delegated specialist. Use only the tools explicitly listed in your instructions.`);
    return { observations };
  }

  // Rate limiting: check per-tool and global limits
  if (!toolRateLimiter.consume(toolCall.id)) {
    observations.push(`RATE LIMITED: ${toolCall.id} — too many calls per minute. Try a different approach or wait.`);
    return { result: 'rate_limited', observations };
  }
  if (!globalToolLimiter.consume('global')) {
    observations.push('RATE LIMITED: Too many tool calls overall per minute. Slow down.');
    return { result: 'rate_limited', observations };
  }

  if (toolCall.id === 'sub_agent_call') {
    const { prompt: subPrompt, agent } = toolCall.args as { provider?: string; prompt: string; agent?: string };
    const provider = (toolCall.args.provider as string) || defaultSubAgentProvider();
    onThought?.(agent ? `Delegating to sub-agent (${provider}) as ${agent}...` : `Delegating to sub-agent (${provider})...`);
    const subRes = await delegateTask(provider, subPrompt, signal, agent);
    observations.push(`SUB-AGENT (${provider}): ${subRes}`);
    return { observations };
  }

  if (toolCall.id === 'request_clarification') {
    // Allow several rounds of clarifying questions (each round can bundle up
    // to ~6 fields in one form) so GIA can get what it actually needs before
    // answering. Each call ends the turn with a question form, so a new round
    // only starts after the user answers.
    if (state.clarificationAttempts >= 4) {
      observations.push('OBSERVATION: You have already asked 4 rounds of clarifying questions. Respond as best you can with the information you already have — do not ask again.');
      return { result: 'skip', observations };
    }
    state.clarificationAttempts++;
    const tool = GiaTools.getTool('request_clarification');
    if (tool) {
      await tool.execute(toolCall.args);
      return { result: '__CLARIFICATION__', observations };
    }
    return { observations };
  }

  const tool = GiaTools.getTool(toolCall.id);
  if (!tool) {
    // The model hallucinated a tool id. Previously this returned zero
    // observations, so the turn ended silently with the raw ```tool block
    // shown as the answer. Feed the failure back so the model adapts.
    useGiaStore.getState().setCurrentTool(null);
    logger.warn(`[toolRunner] Unknown tool requested: ${toolCall.id}`);
    observations.push(`ERROR: tool "${toolCall.id}" does not exist. Available tools are listed in your instructions — pick one of those, or answer directly without a tool.`);
    return { result: 'unknown_tool', observations };
  }

  // On-Device Mode check runs BEFORE the permission gate: never pop a
  // permission dialog for a tool that offline mode is about to block.
  // Only tools that run entirely on-device may execute. Anything that
  // would touch the network (web, messaging, social, cloud) is blocked
  // with a clear observation so the model adapts instead of retrying a
  // tool that will never be allowed this turn.
  if (isOnDeviceMode() && !isOnDeviceTool(toolCall.id)) {
    useGiaStore.getState().setCurrentTool(null);
    onThought?.(`🔒 ${tool.name} blocked — On-Device Mode`);
    observations.push(`BLOCKED (On-Device Mode): ${toolCall.id} is not available while On-Device Mode is on — it needs the network. Use on-device tools only (memory, notes, tasks, clipboard, local files, device info, local ML). If the task cannot be done on-device, say so and suggest turning On-Device Mode off in Settings → Reliability.`);
    return { observations };
  }

  // Permission gate: tools that touch protected capabilities (camera,
  // location, contacts, SMS, ...) must be granted by the user BEFORE
  // execution. ensureGranted shows the in-app popup / native prompt on
  // first use and resolves once the user decides. A denial skips the tool
  // with a clear observation so GIA adapts instead of erroring cryptically.
  const requiredPerms = permissionsForTool(toolCall.id);
  if (requiredPerms.length > 0) {
    onThought?.(`🔑 Checking permission: ${PERMISSION_METADATA[requiredPerms[0]].label}...`);
    let permitted = false;
    try {
      permitted = await ensureGranted(toolCall.id, tool.name);
    } catch {
      permitted = false;
    }
    if (!permitted) {
      useGiaStore.getState().setCurrentTool(null);
      onThought?.(`🚫 ${tool.name} skipped — permission not granted`);
      observations.push(`PERMISSION DENIED: The user did not grant ${requiredPerms.map(p => PERMISSION_METADATA[p].label).join(' + ')} for ${toolCall.id}. Do NOT retry this tool this turn. Tell the user what you couldn't do and why, and that they can enable it in Settings → Permissions (or grant it when prompted next time). Continue with the rest of the request without it.`);
      return { observations };
    }
  }

  const validationError = validateToolArgs(toolCall.id, toolCall.args);
  if (validationError) {
    observations.push(`VALIDATION ERROR: ${validationError}. Please fix and retry.`);
    return { result: 'validation_error', observations };
  }

  const protocolId = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const protocol: ProtocolProposal = {
    id: protocolId,
    type: toolToProtocolType(toolCall.id),
    summary: tool.name,
    description: `Execute ${tool.name} with provided arguments`,
    args: toolCall.args,
    impact: toolToImpact(toolCall.id),
    state: 'proposed',
    createdAt: Date.now(),
    trace: [],
    messageId,
  };
  useProtocolStore.getState().propose(protocol);

  const argsStr = Object.entries(toolCall.args || {}).map(([k, v]) => {
    const s = String(v);
    return `${k}: ${s.length > 80 ? s.slice(0, 80) + '…' : s}`;
  }).join(', ');
  onThought?.(`🧠 ${tool.name} → ${argsStr}`);

  const needsConfirm = !useProtocolStore.getState().isAutoConfirmed(protocol.type);
  if (needsConfirm) {
    const action = await useProtocolStore.getState().waitForConfirmation(protocolId, 120_000);
    if (action.type === 'reject') {
      observations.push(`User rejected tool execution: ${toolCall.id}`);
      useProtocolStore.getState().setFailed(protocolId, 'Rejected by user');
      return { result: 'rejected', observations };
    }
    if (action.type === 'modify' && action.modifiedArgs) {
      toolCall.args = action.modifiedArgs;
    }
  }

  useProtocolStore.getState().setExecuting(protocolId);
  onThought?.(`⚡ Executing: ${tool.name}...`);
  useGiaStore.getState().setCurrentTool(toolCall.id);
  // Chat's in-message trace reads this directly and re-renders immediately;
  // the thought callback above only reaches it after the next message update
  // (ISSUES.md #10).
  if (messageId) useGiaStore.getState().setLiveTool(messageId, tool.name);

  // Emit live search activity event before execution starts.
  // Do NOT auto-open the slide-up panel — the user controls that via
  // the globe button.  Tracking events so the badge count is accurate.
  const isWebTool = ['web_search', 'read_url', 'browser_navigate'].includes(toolCall.id);
  if (isWebTool) {
    const sa = useSearchActivity.getState();
    if (toolCall.id === 'web_search') {
      sa.addEvent({ type: 'query', message: (toolCall.args.query as string) || '', done: false });
    } else {
      const u = (toolCall.args.url as string) || '';
      sa.addEvent({ type: 'fetch', message: u, url: u, done: false });
    }
  }

  const execStartTime = performance.now();
  let result: ToolResult;
  let toolAttempts = 0;
  const maxToolAttempts = 3;

  // Offline handling — for safe read-only web tools, queue the call instead of
  // burning retries: it replays automatically when connectivity returns.
  const OFFLINE_QUEUE_SAFE_TOOLS = new Set([
    'web_search', 'read_url', 'browser_navigate', 'page_info',
    'wikipedia', 'weather', 'define', 'github', 'search_places', 'get_directions',
  ]);
  if (typeof navigator !== 'undefined' && !navigator.onLine && OFFLINE_QUEUE_SAFE_TOOLS.has(toolCall.id)) {
    import('../OfflineQueue').then(({ enqueue }) => enqueue(toolCall.id, toolCall.args));
    useProtocolStore.getState().setFailed(protocolId, 'Queued offline — will replay on reconnect');
    useGiaStore.getState().setCurrentTool(null);
    onThought?.(`📡 ${tool.name} queued for offline replay`);
    observations.push(`TOOL QUEUED OFFLINE: ${toolCall.id} — you're offline. It will replay automatically when connection returns.`);
    return { observations };
  }

  const toolContext = {
    signal,
    onProgress: (progress: number, label: string) => {
      useProtocolStore.getState().setProgress(protocolId, progress, label);
      if (messageId && label) useGiaStore.getState().setLiveTool(messageId, `${tool.name} · ${label}`);
    },
    onThought: (thought: string) => {
      onThought?.(`  · ${thought}`);
    },
  };

  while (true) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    try {
      result = await withToolTimeout(
        () => tool.execute(toolCall.args, toolContext),
        signal,
        TOOL_EXECUTION_TIMEOUT_MS,
      );
    } catch (e: unknown) {
      // A timeout is a permanent failure for this tool — retrying it would just
      // burn another 120s, so classify it alongside validation/auth errors.
      result = { success: false, content: '', error: e instanceof Error ? e.message : 'Unknown error' };
    }
    // Don't retry permanent failures: validation errors, auth errors, "not found", parse errors.
    // A timeout is included — the tool already consumed its full budget, so a
    // retry would just stall the turn for another 120s.
    const errorMsg = result!.error || '';
    const isPermanent = /validation|auth|not found|permission|invalid|parse|syntax|timed out|did not respond|abandoned/i.test(errorMsg);
    if (result.success || isPermanent || toolAttempts >= maxToolAttempts - 1) break;
    toolAttempts++;
    const backoff = Math.min(1000 * Math.pow(2, toolAttempts), 8000);
    onThought?.(`⚠️ ${tool.name} attempt ${toolAttempts} failed — retrying in ${backoff}ms...`);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, backoff);
      if (signal) {
        const onAbort = () => { clearTimeout(timer); reject(new DOMException('Aborted', 'AbortError')); };
        signal.addEventListener('abort', onAbort, { once: true });
      }
    });
  }
  useGiaStore.getState().setCurrentTool(null);
  if (messageId) useGiaStore.getState().setLiveTool(messageId, null);
  AnalyticsService.trackTool(toolCall.id, result!.success);
  AnalyticsTracker.trackToolExecuted(toolCall.id, result!.success, Math.round(performance.now() - execStartTime), result!.error);

  const hint = FALLBACK_HINTS[toolCall.id];
  const obs = result!.success
    ? `OBSERVATION: Success\n${truncateObservation(result!.content)}`
    : `TOOL FAILED: ${toolCall.id} — ${result!.error || 'Unknown error'}. ${hint ? `Try using '${hint}' instead or use a completely different approach.` : 'Use a different approach or tool to achieve the same goal.'} If no alternative works, inform the user about the failure and suggest next steps.`;
  onThought?.(result!.success ? `✅ ${toolCall.id} completed successfully` : `⚠️ ${toolCall.id} failed — trying alternative...`);

  if (result!.success) {
    useProtocolStore.getState().setCompleted(protocolId, result!.content, result!.sources);
    if (sourcesAcc && result!.sources?.length) {
      for (const s of result!.sources) {
        if (!sourcesAcc.includes(s.url)) sourcesAcc.push(s.url);
      }
    }
    // Complete search activity events (started before execution)
    if (isWebTool) {
      const sa = useSearchActivity.getState();
      const msg = toolCall.id === 'web_search'
        ? (toolCall.args.query as string) || ''
        : (toolCall.args.url as string) || '';
      sa.completeEvent(msg);
      if (toolCall.id === 'web_search') {
        sa.addEvent({ type: 'info', message: `Found ${result!.sources?.length || 0} results`, done: true });
        result!.sources?.forEach((s: { title: string; url: string }) => sa.addSource({ title: s.title, url: s.url, snippet: '', source: 'web' }));
      } else {
        if (result!.sources?.length) {
          result!.sources.forEach((s: { title: string; url: string }) => sa.addSource({ title: s.title, url: s.url, snippet: '', source: 'web' }));
        } else {
          sa.addSource({ title: (toolCall.args.url as string) || '', url: (toolCall.args.url as string) || '', snippet: '', source: 'web' });
        }
      }
    }
  } else {
    useProtocolStore.getState().setFailed(protocolId, result!.error || 'Unknown error');
  }

  observations.push(obs);
  useGiaStore.getState().addConsoleLog({
    type: result!.success ? 'tool' : 'error',
    content: `Tool: ${toolCall.id}\nResult: ${result!.content.slice(0, 500)}`,
  });

  return { observations };
}

export async function executeToolBlocks(
  text: string,
  state: ExecutionState,
  onThought?: ThoughtFn,
  signal?: AbortSignal,
  sourcesAcc?: string[],
  messageId?: string,
  allowedToolIds?: string[],
): Promise<{ didExecute: boolean; result?: string }> {
  const toolCalls = extractToolCalls(text);
  if (!toolCalls.length) {
    // A tool call block was opened but never closed (hit the token limit, or
    // just got the syntax wrong — mainly seen with local/on-device models
    // that have no native structured tool calling and have to free-generate
    // the tag syntax as raw text). Previously this silently fell through to
    // didExecute: false and the dangling opening tag / partial JSON got
    // shown to the user as if it were the real answer. Ask for a clean
    // retry instead of surfacing that.
    if (hasTruncatedToolCall(text)) {
      state.currentPrompt = 'Your previous response was cut off in the middle of a tool call. Please retry the tool call from the start, complete, in a single message.';
      return { didExecute: true, result: 'truncated_tool_call' };
    }
    return { didExecute: false };
  }

  const isGodMode = useGiaStore.getState().extThinking;

  // Track claimed tools
  for (const tc of toolCalls) {
    AnalyticsTracker.trackToolClaimed(tc.id);
  }

  const blockedCalls = allowedToolIds
    ? toolCalls.filter((call) => !allowedToolIds.includes(call.id))
    : [];
  const executableCalls = allowedToolIds
    ? toolCalls.filter((call) => allowedToolIds.includes(call.id))
    : toolCalls;
  const groups = getIndependentGroups(executableCalls);
  const allObservations = blockedCalls.map(
    (call) => `BLOCKED: ${call.id} is not available to this delegated specialist. Use only the tools explicitly listed in your instructions.`,
  );

  for (const group of groups) {
    if (signal?.aborted) break;

    // Sub-agent batch — run all in parallel via SubAgentManager
    if (group.length > 0 && group[0].id === 'sub_agent_call') {
      const manager = new SubAgentManager(isGodMode ? 8 : 5, isGodMode);
      // Note: SubAgentManager selects its own personas (AGENT_ROLES, keyword-matched
      // or role-assigned per identity) rather than using the caller-specified `agent`
      // param — that param is only meaningful for single delegateTask() calls outside
      // a batch. See SubAgentManager.executeOne, which now passes identity.name through.
      const tasks = group.map((call) => ({
        provider: (call.args.provider as string) || defaultSubAgentProvider(),
        prompt: (call.args.prompt as string) || '',
        agent: call.args.agent as string | undefined,
      }));
      onThought?.(`Spawning ${group.length} sub-agents in parallel${isGodMode ? ' [GOD MODE]' : ''}...`);
      await manager.runAll(tasks, signal);
      const results = manager.synthesize();
      manager.markFinished();
      allObservations.push(`SUB-AGENT RESULTS:\n${results}`);
      state.history.push({ role: 'assistant', content: text });
      state.history.push({ role: 'user', content: allObservations.join('\n') });
      state.currentPrompt = `Sub-agents completed. Use their findings to respond.`;
      return { didExecute: true };
    }

    if (group.length === 1) {
      const call = group[0];
      try {
        const { result, observations } = await executeSingleTool(call, state, onThought, signal, sourcesAcc, messageId, allowedToolIds);
        allObservations.push(...observations);
        if (result === '__CLARIFICATION__') {
          const cleanText = text.replace(/```tool\n[\s\S]*?\n```/g, '').trim();
          state.history.push({ role: 'assistant', content: cleanText || 'I need some clarification.' });
          return { didExecute: true, result: '__CLARIFICATION__' };
        }
        if (result === 'rejected') {
          state.history.push({ role: 'assistant', content: text });
          state.history.push({ role: 'user', content: `User rejected tool execution: ${call.id}` });
          state.currentPrompt = `User rejected the tool. Please respond without using it.`;
          return { didExecute: true };
        }
      } catch (e: unknown) {
        state.history.push({ role: 'assistant', content: text });
        state.history.push({ role: 'user', content: `ERROR parsing tool call: ${e instanceof Error ? e.message : 'Unknown error'}` });
        state.currentPrompt = `Tool call was malformed. Please fix JSON and try again.`;
        return { didExecute: true, result: 'malformed_json' };
      }
    } else {
      // Parallel execution for independent tools
      try {
        onThought?.(`⚡ Running ${group.length} tools in parallel...`);
        const results = await Promise.all(
          group.map((call) => executeSingleTool(call, state, onThought, signal, sourcesAcc, messageId, allowedToolIds))
        );

        for (const { result, observations } of results) {
          allObservations.push(...observations);
          if (result === '__CLARIFICATION__') {
            const cleanText = text.replace(/```tool\n[\s\S]*?\n```/g, '').trim();
            state.history.push({ role: 'assistant', content: cleanText || 'I need some clarification.' });
            return { didExecute: true, result: '__CLARIFICATION__' };
          }
          if (result === 'rejected') {
            state.history.push({ role: 'assistant', content: text });
            state.history.push({ role: 'user', content: `User rejected tool execution: ${group.map((c) => c.id).join(', ')}` });
            state.currentPrompt = `User rejected the tool. Please respond without using it.`;
            return { didExecute: true };
          }
        }
        onThought?.(`✅ ${group.length} parallel tools completed`);
      } catch (e: unknown) {
        state.history.push({ role: 'assistant', content: text });
        state.history.push({ role: 'user', content: `ERROR in parallel execution: ${e instanceof Error ? e.message : 'Unknown error'}` });
        state.currentPrompt = `Tool execution error. Please try a different approach.`;
        return { didExecute: true, result: 'parallel_error' };
      }
    }
  }

  if (allObservations.length > 0) {
    state.history.push({ role: 'assistant', content: text });
    state.history.push({ role: 'user', content: allObservations.join('\n') });
    state.currentPrompt = `Tool(s) finished. ${allObservations.every(o => o.startsWith('OBSERVATION: Success')) ? 'Proceed.' : 'Some failed. Try fallback or different approach. Keep going.'}`;
    return { didExecute: true };
  }

  return { didExecute: false };
}
