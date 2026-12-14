import { describe, it, expect } from 'vitest';
import { planDelegation } from '../delegationPlanner';

describe('upfront delegation plan (issue #8)', () => {
  it('splits a multi-part research request into named workstreams', () => {
    const plan = planDelegation(
      'Research the history ofvariable engines and analyze the pattern of adoption across 2024 and 2025',
    );
    expect(plan).not.toBeNull();
    expect(plan!.workstreams.length).toBeGreaterThanOrEqual(2);
    expect(new Set(plan!.workstreams.map(w => w.agent)).size).toBe(plan!.workstreams.length);
    expect(plan!.directive).toContain('sub_agent_call');
    expect(plan!.directive).toContain('synthesize');
  });

  it('does not plan for a simple, single-subject question', () => {
    expect(planDelegation('What is the capital of Ghana and how large is its population?')).toBeNull();
  });

  it('respects an explicit opt-out', () => {
    expect(planDelegation('Do not delegate this. Research the history of Accra and analyze its growth since 2000 myself.')).toBeNull();
  });

  it('recognises a numbered multi-part task', () => {
    const plan = planDelegation(
      'Audit this repository: 1) review the security of the login flow, 2) analyze the performance of the chat renderer, 3) check the documentation for stale claims',
    );
    expect(plan?.workstreams.length).toBeGreaterThanOrEqual(2);
  });
});
