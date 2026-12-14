/**
 * Deterministic verification harness for the Autonomy / tool / sub-agent chain.
 *
 * WHY THIS EXISTS
 * ---------------
 * Driving GIA through a live model (especially a 7B local model) tests the
 * model's ability to emit parseable tool JSON as much as it tests GIA itself.
 * That makes correctness impossible to verify: the same input passes or fails
 * depending on the model's mood and the context window.
 *
 * This harness mocks exactly ONE seam — ProviderService.callProvider, the
 * point where a model response enters GiaBrain — and feeds it canned model
 * output. Everything downstream (tool parsing, ToolRegistry dispatch,
 * permission/protocol flow, tool execution, observation feedback, reflection,
 * autonomy store persistence) runs for real. The result is repeatable, fast,
 * and assertable: it verifies GIA's machinery, not the model's luck.
 *
 * To verify a model's tool-format reliability separately, run the same golden
 * prompts against that model and record how often it produces valid blocks.
 * That is a compatibility matrix, not a correctness test.
 */

import { describe, it, expect, beforeEach, beforeAll, vi } from 'vitest';

// ---------------------------------------------------------------------------
// Seam 1: the notes store. Kept in-memory so tool output persistence can be
// asserted directly (this was the exact symptom: "note tool ran, 0 notes").
// ---------------------------------------------------------------------------
let mockNotes: Record<string, unknown>[] = [];

vi.mock('../../../store/useNotesStore', () => ({
  useNotesStore: Object.assign(vi.fn(() => ({})), {
    getState: () => ({
      notes: mockNotes,
      addNote: vi.fn((note: unknown) => {
        const id = `note-${mockNotes.length}`;
        mockNotes.push({ ...(note as object), id });
        return id;
      }),
      updateNote: vi.fn(),
      deleteNote: vi.fn((id: string) => {
        mockNotes = mockNotes.filter(n => (n as { id: string }).id !== id);
      }),
      togglePin: vi.fn(),
      searchNotes: vi.fn((q: string) =>
        mockNotes.filter(n => JSON.stringify(n).toLowerCase().includes(q.toLowerCase()))
      ),
      getNote: vi.fn((id: string) => mockNotes.find(n => (n as { id: string }).id === id)),
    }),
  }),
  randomNoteColor: vi.fn(() => '#fef3c7'),
}));

// ---------------------------------------------------------------------------
// Seam 2: the model. Every canned response is a BrainResponse.
// ---------------------------------------------------------------------------
const callProvider = vi.fn<(...args: unknown[]) => Promise<unknown>>();

vi.mock('../../ProviderService', () => ({
  default: {
    callProvider: (...args: unknown[]) => callProvider(...args),
  },
}));

// ---------------------------------------------------------------------------
// Seam 3: sub-agents. We assert they were invoked and their result fed back;
// we do not run a second model inside them.
// ---------------------------------------------------------------------------
const subAgentRunAll = vi.fn(async () => {});
const subAgentSynthesize = vi.fn(() => 'SUB-AGENT RESULT: research complete');
const subAgentMarkFinished = vi.fn();

vi.mock('../../brain/SubAgentManager', () => ({
  SubAgentManager: class {
    constructor() {}
    runAll = subAgentRunAll;
    synthesize = subAgentSynthesize;
    markFinished = subAgentMarkFinished;
  },
}));

const { default: GiaBrain } = await import('../../GiaBrain');
const { default: GiaTools } = await import('../../GiaTools');
const { noteTools } = await import('../../tools/notes');
const { useProtocolStore } = await import('../../../store/useProtocolStore');
const { useProviderStore } = await import('../../../store/useProviderStore');
const { useGiaStore } = await import('../../../store/useGiaStore');
const { useAutonomyStore } = await import('../../../store/useAutonomyStore');
const { autonomousAgent } = await import('../AutonomousAgent');

// --- helpers ---------------------------------------------------------------
function response(text: string) {
  return { text, provider: 'test-provider', model: 'test-model' };
}

function toolBlock(id: string, args: Record<string, unknown>): string {
  return `\`\`\`tool\n${JSON.stringify({ id, args })}\n\`\`\``;
}

function lastRequestText(index: number): string {
  const req = callProvider.mock.calls[index][0] as {
    prompt: string;
    history?: { role: string; content: unknown }[];
  };
  return JSON.stringify({ prompt: req.prompt, history: req.history ?? [] });
}

beforeAll(() => {
  // Only the tools under test need to be registered; the full registry is a
  // production concern and would pull in network/native modules here.
  for (const tool of noteTools) GiaTools.registerTool(tool);
});

beforeEach(() => {
  mockNotes = [];
  callProvider.mockReset();
  subAgentRunAll.mockClear();
  subAgentSynthesize.mockClear();
  subAgentMarkFinished.mockClear();

  // Auto-confirm every protocol so the tool flow never blocks on a UI prompt.
  useProtocolStore.setState({
    protocols: [],
    consoleProtocols: [],
    pendingConfirm: null,
    pendingQueue: [],
    autoConfirmTypes: [],
    fullAutonomy: true,
  });

  // Make GoalPlanner / ReflectionEngine take their LLM path (not fallback).
  useProviderStore.setState({
    activeProvider: 'test-provider',
    providers: {
      'test-provider': { enabled: true, apiKey: 'test-key', model: 'test-model' },
    },
    availableModels: {},
  } as never);

  useGiaStore.setState({ responseCache: false } as never);

  useAutonomyStore.setState({
    goals: [],
    plans: [],
    reflections: [],
    config: {
      enabled: false, // suppress fire-and-forget auto-start; tests drive steps explicitly
      proactivenessLevel: 0.5,
      maxConcurrentGoals: 3,
      reflectionRequired: true,
      idleThresholdMs: 300000,
    },
    lastUserActivity: Date.now(),
    activeGoalId: null,
  });
});

describe('verification harness: GiaBrain tool loop', () => {
  it('executes a tool block, persists its output, and feeds the observation back before answering', async () => {
    callProvider
      .mockResolvedValueOnce(response(toolBlock('note_create', { title: 'Harness Note', content: 'persisted' })))
      .mockResolvedValueOnce(response('Done — note created.'));

    const thoughts: string[] = [];
    const result = await GiaBrain.generate({
      prompt: 'create a note',
      onThought: t => thoughts.push(t),
    });

    expect(result.text).toBe('Done — note created.');
    expect(callProvider).toHaveBeenCalledTimes(2);

    // The tool actually ran and persisted (this is the "0 notes" symptom).
    expect(mockNotes).toHaveLength(1);
    expect(mockNotes[0]).toMatchObject({ title: 'Harness Note', content: 'persisted' });

    // The second model call saw the tool result.
    expect(lastRequestText(1)).toContain('Created note');
    expect(thoughts.join('\n')).toContain('Executing note_create');
  });

  it('surfaces an execution status for minified JSON tool blocks', async () => {
    callProvider
      .mockResolvedValueOnce(response(toolBlock('note_create', { title: 'Minified' })))
      .mockResolvedValueOnce(response('Created.'));

    const thoughts: string[] = [];
    await GiaBrain.generate({ prompt: 'create a note', onThought: t => thoughts.push(t) });

    // Regression: the old status regex could not see past the leading `{`,
    // so no "Executing note_create" line ever reached the UI.
    expect(thoughts.join('\n')).toContain('Executing note_create');
  });

  it('retries a truncated tool call instead of returning the dangling block as the answer', async () => {
    const truncated = 'Working on it.\n```tool\n{"id": "note_create", "args": {"title": "Half';
    callProvider
      .mockResolvedValueOnce(response(truncated))
      .mockResolvedValueOnce(response(toolBlock('note_create', { title: 'Recovered Note' })))
      .mockResolvedValueOnce(response('Recovered and created.'));

    const result = await GiaBrain.generate({ prompt: 'create a note' });

    expect(result.text).toBe('Recovered and created.');
    expect(callProvider).toHaveBeenCalledTimes(3);
    expect(mockNotes.map(n => n.title)).toEqual(['Recovered Note']);
    expect(lastRequestText(1)).toContain('cut off in the middle of a tool call');
  });

  it('executes a sub-agent call and feeds the synthesized result back', async () => {
    callProvider
      .mockResolvedValueOnce(response(toolBlock('sub_agent_call', { prompt: 'Research X', agent: 'Onyx' })))
      .mockResolvedValueOnce(response('Here are the research findings.'));

    const result = await GiaBrain.generate({ prompt: 'delegate research' });

    expect(subAgentRunAll).toHaveBeenCalledTimes(1);
    expect(subAgentSynthesize).toHaveBeenCalledTimes(1);
    expect(subAgentMarkFinished).toHaveBeenCalledTimes(1);
    expect(result.text).toBe('Here are the research findings.');
    expect(lastRequestText(1)).toContain('SUB-AGENT RESULT: research complete');
  });

  it('does not execute a hallucinated tool id and tells the model it does not exist', async () => {
    callProvider
      .mockResolvedValueOnce(response(toolBlock('definitely_not_a_tool', { x: 1 })))
      .mockResolvedValueOnce(response('Sorry, I cannot do that.'));

    const result = await GiaBrain.generate({ prompt: 'do the impossible' });

    expect(result.text).toBe('Sorry, I cannot do that.');
    expect(callProvider).toHaveBeenCalledTimes(2);
    expect(lastRequestText(1)).toContain('does not exist');
    expect(mockNotes).toHaveLength(0);
  });
});

describe('verification harness: autonomy chain', () => {
  it('gives LLM-produced steps an explicit pending status so they are executable', async () => {
    const plan = {
      steps: [{ description: 'Step A', action: 'Do A', expectedOutcome: 'A done' }],
      summary: 'A',
    };
    callProvider.mockResolvedValueOnce(response(JSON.stringify(plan)));

    await autonomousAgent.createGoal('Status regression', 'Steps must be pending');

    const state = useAutonomyStore.getState();
    expect(state.plans[0].steps[0].status).toBe('pending');
    expect(state.getNextActionableStep()).not.toBeNull();
  });

  it('runs a goal end to end: LLM plan → tool step → reflection → completion → persistence', async () => {
    const plan = {
      steps: [{
        description: 'Create a note',
        action: 'Use the note_create tool',
        expectedOutcome: 'A note titled Goal Note exists',
        assignedTool: 'note_create',
      }],
      summary: 'Create a note',
    };
    const reflection = {
      outcome: 'success',
      assessment: 'The note was created as requested',
      lessonsLearned: [],
      confidence: 0.9,
    };

    callProvider
      .mockResolvedValueOnce(response(JSON.stringify(plan)))                                  // GoalPlanner.decompose
      .mockResolvedValueOnce(response(toolBlock('note_create', { title: 'Goal Note', content: 'from autonomy' }))) // step, iteration 1
      .mockResolvedValueOnce(response('Created the note as requested.'))                      // step, iteration 2
      .mockResolvedValueOnce(response(JSON.stringify(reflection)));                           // ReflectionEngine.evaluate

    const goalId = await autonomousAgent.createGoal('Create a note', 'Create a note in GIA');

    // createGoal does not auto-start when autonomy is disabled; drive the step explicitly.
    const next = useAutonomyStore.getState().getNextActionableStep();
    expect(next).not.toBeNull();
    await autonomousAgent.executeStep(next!.goal, next!.plan, next!.step);

    const state = useAutonomyStore.getState();
    const goal = state.goals.find(g => g.id === goalId)!;

    expect(goal.status).toBe('completed');
    expect(goal.progress).toBe(100);
    expect(state.plans).toHaveLength(1);
    expect(state.plans[0].status).toBe('completed');
    expect(state.plans[0].steps[0].status).toBe('completed');
    expect(state.reflections).toHaveLength(1);
    expect(state.reflections[0].outcome).toBe('success');
    expect(mockNotes.map(n => n.title)).toEqual(['Goal Note']);
    expect(callProvider).toHaveBeenCalledTimes(4);
  });

  it('falls back to a deterministic template plan when the model is not configured', async () => {
    useProviderStore.setState({
      activeProvider: 'test-provider',
      providers: { 'test-provider': { enabled: false, apiKey: '', model: 'test-model' } },
    } as never);

    const goalId = await autonomousAgent.createGoal('Offline goal', 'No model available');
    const state = useAutonomyStore.getState();

    expect(callProvider).not.toHaveBeenCalled();
    expect(state.goals.find(g => g.id === goalId)).toBeDefined();
    expect(state.plans[0].steps.length).toBeGreaterThanOrEqual(3);
    expect(state.plans[0].steps[0].assignedTool).toBe('web_search');
  });

  it('marks a step failed when reflection reports failure, so the goal does not silently succeed', async () => {
    const plan = {
      steps: [{ description: 'Attempt X', action: 'Try X', expectedOutcome: 'X done' }],
      summary: 'Attempt X',
    };
    const reflection = {
      outcome: 'failure',
      assessment: 'The tool result did not satisfy the step',
      lessonsLearned: ['Verify the observation before claiming success'],
      confidence: 0.8,
    };

    callProvider
      .mockResolvedValueOnce(response(JSON.stringify(plan)))
      .mockResolvedValueOnce(response('I tried but could not complete it.'))
      .mockResolvedValueOnce(response(JSON.stringify(reflection)));

    await autonomousAgent.createGoal('Fail goal', 'A goal whose step fails');
    const next = useAutonomyStore.getState().getNextActionableStep()!;
    await autonomousAgent.executeStep(next.goal, next.plan, next.step);

    const state = useAutonomyStore.getState();
    expect(state.plans[0].status).toBe('failed');
    expect(state.reflections[0].outcome).toBe('failure');
    expect(state.goals[0].status).toBe('active'); // goal stays open for retry
  });
});
