import { AGENT_ROLES, type AgentRole } from './SubAgentManager';

/**
 * issue #8: an upfront routing pass. Until now the only nudge to delegate
 * was a line in the system prompt, and the model usually ignored it. This
 * planner looks at the user's request once, decides whether it has genuinely
 * independent workstreams, and hands GIA an explicit split plan before the
 * first model call. Synthesis is already handled by SubAgentManager.synthesize()
 * and surfaced live by AgentSwarmDashboard / DelegationTree.
 */
export interface DelegationWorkstream {
  task: string;
  agent: string;
}

export interface DelegationPlan {
  workstreams: DelegationWorkstream[];
  /** Text injected into the system prompt for this turn. */
  directive: string;
}

const PARALLEL_VERB = /\b(compare|comparison|versus|\bvs\b|research|analy[sz]e|review|audit|evaluate|investigate|explore|benchmark|assess|summari[sz]e)\b/i;
const OPT_OUT = /\b(no agents?|without agents?|do not delegate|don't delegate|yourself|no sub-agents?)\b/i;

function splitWorkstreams(query: string): string[] {
  const numbered = query.split(/(?:^|\s)(?:\d+[.):]|[-*])\s+/).map(s => s.trim()).filter(Boolean);
  const candidates = numbered.length >= 2
    ? numbered
    : query.split(/\s+(?:and|versus|vs\.?)\s+|,\s*(?:and\s+)?|\s*;\s*/).map(s => s.trim()).filter(Boolean);
  return candidates
    .map(s => s.replace(/^(please|can you|could you|help me|i want you to)\s+/i, '').trim())
    .filter(s => s.split(/\s+/).length >= 4)
    .slice(0, 4);
}

function pickAgent(task: string, used: Set<string>): AgentRole {
  const words = new Set(task.toLowerCase().split(/\W+/).filter(w => w.length > 3));
  let best: AgentRole | undefined;
  let bestScore = 0;
  for (const role of AGENT_ROLES) {
    if (used.has(role.name)) continue;
    const score = role.keywords.reduce((n, k) => n + (words.has(k) ? 1 : 0), 0);
    if (score > bestScore) { best = role; bestScore = score; }
  }
  return best ?? AGENT_ROLES.find(r => !used.has(r.name)) ?? AGENT_ROLES[0];
}

export function planDelegation(query?: string): DelegationPlan | null {
  if (!query || query.length < 40 || OPT_OUT.test(query) || !PARALLEL_VERB.test(query)) return null;
  const parts = splitWorkstreams(query);
  if (parts.length < 2) return null;

  const used = new Set<string>();
  const workstreams = parts.map(task => {
    const agent = pickAgent(task, used);
    used.add(agent.name);
    return { task, agent: agent.name };
  });

  const steps = workstreams
    .map((w, i) => `${i + 1}) ${w.task} — assign to ${w.agent}`)
    .join('\n');
  return {
    workstreams,
    directive: `## Pre-computed delegation plan\nThis request has ${workstreams.length} independent workstreams. Before answering, issue one \`sub_agent_call\` per workstream with these exact agent names, each with a self-contained objective:\n${steps}\nThen synthesize all reports into one answer: agree on the verdict, preserve dissent, and say which findings are verified. Do not skip the split or repeat the same task across agents.`,
  };
}
