import { describe, expect, it } from 'vitest';
import { permissionAsk } from '../../../src/core/agents/permissions';

describe('permissionAsk', () => {
  it('shows a command with what it is for, and why auto mode asks without its terminal colours', () => {
    expect(permissionAsk('p1', { tool_name: 'Bash', input: { command: 'kusto query', description: 'Count the orders' }, decision_reason: '\u001b[33mReads a production database\u001b[0m' }, '/wt')).toEqual({
      id: 'p1',
      kind: 'command',
      tool: 'Bash',
      subject: 'kusto query',
      detail: 'Count the orders',
      reason: 'Reads a production database',
    });
  });

  it('names a file to change relative to the checkout, one outside it as it is', () => {
    expect(permissionAsk('p2', { tool_name: 'Edit', input: { file_path: '/wt/src/a.ts', old_string: 'x', new_string: 'y' } }, '/wt')).toMatchObject({ kind: 'edit', subject: 'src/a.ts', detail: null });
    expect(permissionAsk('p3', { tool_name: 'Write', input: { file_path: '/elsewhere/b.ts', content: '' } }, '/wt')).toMatchObject({ kind: 'edit', subject: '/elsewhere/b.ts' });
  });

  it('shows a plan, and any other tool by its name with what it would do', () => {
    expect(permissionAsk('p4', { tool_name: 'ExitPlanMode', input: { plan: '1. Move it' } }, '/wt')).toMatchObject({ kind: 'plan', subject: 'Plan', detail: '1. Move it' });
    expect(permissionAsk('p5', { tool_name: 'WebFetch', display_name: 'Fetch', description: 'Read example.com', input: { url: 'https://example.com' } }, '/wt')).toMatchObject({ kind: 'tool', subject: 'Fetch', detail: 'Read example.com' });
    expect(permissionAsk('p6', { tool_name: 'mcp__x__y', input: { a: 1 } }, '/wt')).toMatchObject({ kind: 'tool', subject: 'mcp__x__y', detail: '{"a":1}' });
  });
});
