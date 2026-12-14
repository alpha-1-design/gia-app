import { describe, it, expect, beforeEach } from 'vitest';
import { getSlashCommands, processSlashCommand } from '../SlashCommands';
import { useGiaStore } from '../../store/useGiaStore';

describe('/skill (issue #14)', () => {
  beforeEach(() => {
    useGiaStore.setState({ pendingInput: null, pendingInputAutoSend: true });
  });

  it('is listed in the slash menu and takes an argument', () => {
    const cmd = getSlashCommands().find(c => c.name === 'skill');
    expect(cmd).toBeDefined();
    expect(cmd?.args).toBe(true);
    expect(cmd?.aliases).toContain('skill-create');
  });

  it('routes a description to the model so it calls skill_create', () => {
    const result = processSlashCommand('/skill code review checklist');
    expect(result.handled).toBe(true);
    expect(result.action).toBe('create-skill');
    expect(result.topic).toBe('code review checklist');
  });

  it('asks for a description when none is given', () => {
    const result = processSlashCommand('/skill   ');
    expect(result.handled).toBe(true);
    expect(result.action).toBeUndefined();
    expect(result.message).toMatch(/Describe the skill/);
  });

  it('is not a slash command when the word is only part of a message', () => {
    expect(processSlashCommand('please skill me up').handled).toBe(false);
  });
});
