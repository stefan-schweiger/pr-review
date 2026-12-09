import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CLAUDE_DENIED, claudeArgs, promptLine, startClaude, type ClaudeProcessOptions } from '../../src/main/agents/claudeProcess';
import type { ClaudePermissionAsk } from '../../src/shared/model';

const dir = mkdtempSync(join(tmpdir(), 'prr-claude-process-'));
/**
 * A stand-in for `claude -p --input-format stream-json`: a turn (init, then a result) for each prompt line, an error
 * result for a prompt saying "refuse", and exit code 1 with a message for one saying "crash". A prompt saying
 * "background" starts an agent in the background (and a watcher, which isn't work), which finishes a moment after the
 * turn; Claude then answers in a turn of its own, with no init, as Claude Code does. Exits when stdin ends.
 */
const FAKE = `#!/usr/bin/env node
const rl = require('node:readline').createInterface({ input: process.stdin });
const out = (m) => process.stdout.write(JSON.stringify(m) + '\\n');
let waiting = null;
rl.on('line', (line) => {
  const msg = JSON.parse(line);
  if (msg.type === 'control_response') return waiting && waiting(msg.response);
  if (msg.type === 'control_request') return;
  const text = msg.message.content[0].text;
  if (text.includes('permission')) {
    out({ type: 'system', subtype: 'init', session_id: 's1' });
    out({ type: 'control_request', request_id: 'p1', request: { subtype: 'can_use_tool', tool_name: 'Bash', input: { command: 'npm test', description: 'Run the tests' }, decision_reason: '\\u001b[33mRuns a script\\u001b[0m', tool_use_id: 'tu1' } });
    waiting = (response) => {
      waiting = null;
      const r = response.response;
      const ok = response.request_id === 'p1' && r.behavior === 'allow' && r.updatedInput.command === 'npm test';
      out(ok ? { type: 'result', subtype: 'success', result: 'ran' } : { type: 'result', subtype: 'error_during_execution', is_error: true, result: r.behavior + ': ' + r.message });
    };
    return;
  }
  if (text.includes('crash')) { process.stderr.write('No conversation found with session ID: s1'); process.exit(1); }
  if (text.includes('login')) {
    out({ type: 'system', subtype: 'init', session_id: 's1' });
    out({ type: 'assistant', error: 'authentication_failed', message: { model: '<synthetic>', content: [{ type: 'text', text: 'Failed to authenticate: OAuth session expired and could not be refreshed' }] } });
    out({ type: 'result', subtype: 'success', is_error: true, result: 'Failed to authenticate' });
    process.exit(1);
  }
  out({ type: 'system', subtype: 'init', session_id: 's1' });
  if (text.includes('background')) {
    const watcher = { task_id: 'w1', task_type: 'monitor', description: 'Watch the build', ambient: true };
    out({ type: 'system', subtype: 'background_tasks_changed', tasks: [{ task_id: 'a1', task_type: 'local_agent', description: 'Find the callers' }, watcher] });
    setTimeout(() => {
      out({ type: 'system', subtype: 'task_notification', task_id: 'a1', status: 'completed', output_file: '', summary: 'done' });
      out({ type: 'system', subtype: 'background_tasks_changed', tasks: [watcher] });
      out({ type: 'assistant', message: { content: [{ type: 'text', text: 'Three callers.' }] } });
      out({ type: 'result', subtype: 'success', result: 'Three callers.' });
    }, 150);
  }
  out({ type: 'assistant', message: { content: [{ type: 'text', text: 'ok: ' + text }] } });
  out(text.includes('refuse') ? { type: 'result', subtype: 'error_during_execution', is_error: true, result: 'refused' } : { type: 'result', subtype: 'success', result: 'ok' });
});
rl.on('close', () => process.exit(0));
`;
const before = process.env.PR_REVIEW_CLAUDE;
beforeAll(() => {
  writeFileSync(join(dir, 'claude'), FAKE);
  chmodSync(join(dir, 'claude'), 0o755);
  process.env.PR_REVIEW_CLAUDE = join(dir, 'claude');
});
afterAll(() => {
  if (before === undefined) delete process.env.PR_REVIEW_CLAUDE;
  else process.env.PR_REVIEW_CLAUDE = before;
  rmSync(dir, { recursive: true, force: true });
});

const base = { sessionId: 's1', title: 'PR #7 · Title', model: '', effort: '', mode: 'manual' as const, systemPrompt: 'Work with PR Review.', mcp: { url: 'http://127.0.0.1:1/mcp', headers: { Authorization: 'Bearer t' } } };

describe('claudeArgs', () => {
  it('lets Claude change files, commit and push only while you contribute, never force-push or post reviews; the mode decides the rest, asking through the app', () => {
    const tools = (args: string[], flag: string) => args[args.indexOf(flag) + 1]!.split(',');
    const reading = claudeArgs({ ...base, isNew: false });
    expect(tools(reading, '--allowedTools')).not.toContain('Edit');
    expect(tools(reading, '--disallowedTools')).toEqual(expect.arrayContaining(['Edit', 'Write', 'Bash(git commit:*)', 'Bash(git push:*)', 'Bash(gh api:*)']));
    expect(reading).toEqual(expect.arrayContaining(['--permission-mode', 'manual', '--permission-prompt-tool', 'stdio']));
    const editing = claudeArgs({ ...base, isNew: false, editing: true, mode: 'auto' });
    // Edits and commits aren't granted up front any more: the mode decides, and asks you where it would.
    expect(tools(editing, '--allowedTools')).not.toContain('Edit');
    expect(tools(editing, '--disallowedTools')).not.toContain('Edit');
    expect(tools(editing, '--disallowedTools')).not.toContain('Bash(git commit:*)');
    expect(tools(editing, '--disallowedTools')).toEqual(expect.arrayContaining(['Bash(git push --force:*)', 'Bash(git push -f:*)', 'Bash(gh api:*)', 'Bash(gh pr review:*)', 'AskUserQuestion']));
    expect(editing).toEqual(expect.arrayContaining(['--permission-mode', 'auto']));
  });

  it('starts a new session named after the PR, or resumes one, taking prompts as stream-json on stdin', () => {
    const fresh = claudeArgs({ ...base, isNew: true });
    expect(fresh.slice(0, 6)).toEqual(['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose']);
    expect(fresh).toEqual(expect.arrayContaining(['--session-id', 's1', '--name', 'PR #7 · Title', '--permission-mode', 'manual']));
    expect(fresh).not.toContain('--model');
    expect(fresh).not.toContain('--effort');
    const resumed = claudeArgs({ ...base, isNew: false, model: 'opus', effort: 'high' });
    expect(resumed).toEqual(expect.arrayContaining(['--resume', 's1', '--model', 'opus', '--effort', 'high']));
    expect(resumed).not.toContain('--name');
    expect(resumed[resumed.indexOf('--disallowedTools') + 1]!.split(',')).toEqual(expect.arrayContaining(CLAUDE_DENIED));
  });

  it('gives the rules once, as an addition to Claude Code’s system prompt, not in each prompt', () => {
    const args = claudeArgs({ ...base, isNew: true });
    expect(args[args.indexOf('--append-system-prompt') + 1]).toBe('Work with PR Review.');
  });

  it('sends a prompt as one stream-json user message', () => {
    expect(JSON.parse(promptLine('s1', 'Hi\nthere'))).toEqual({ type: 'user', message: { role: 'user', content: [{ type: 'text', text: 'Hi\nthere' }] }, parent_tool_use_id: null, session_id: 's1' });
  });
});

describe('startClaude', () => {
  const start = (events: string[], asks: ClaudePermissionAsk[] = []) =>
    startClaude({
      ...base,
      isNew: false,
      cwd: dir,
      env: {},
      onTurn: () => events.push('turn'),
      onResult: (error) => events.push(error ? `error: ${error}` : 'answered'),
      onBackground: (tasks) => events.push(`background: ${tasks.map((t) => `${t.kind} ${t.description}`).join(', ')}`),
      onPermission: (ask) => void asks.push(ask),
      onPermissionGone: (id) => events.push(`gone: ${id}`),
    } satisfies ClaudeProcessOptions);

  it('passes on what Claude asks, and sends your answer back: Allow with the tool’s input, Deny with why', async () => {
    for (const allow of [true, false]) {
      const events: string[] = [];
      const asks: ClaudePermissionAsk[] = [];
      const claude = start(events, asks);
      claude.send('needs permission');
      await vi.waitFor(() => expect(asks).toHaveLength(1));
      expect(asks[0]).toEqual({ id: 'p1', kind: 'command', tool: 'Bash', subject: 'npm test', detail: 'Run the tests', reason: 'Runs a script' });
      claude.answer('p1', allow);
      await vi.waitFor(() => expect(events.at(-1)).toMatch(/answered|error/));
      claude.close();
      await claude.ended;
      expect(events.at(-1)).toBe(allow ? 'answered' : 'error: deny: The user declined this in PR Review.');
    }
  });

  it('takes prompts one after another in one process, and exits when there are no more', async () => {
    const events: string[] = [];
    const claude = start(events);
    claude.send('one');
    claude.send('refuse this');
    claude.send('two');
    await new Promise((r) => setTimeout(r, 400));
    claude.close();
    expect(await claude.ended).toBeNull();
    expect(events).toEqual(['turn', 'answered', 'turn', 'error: refused', 'turn', 'answered']);
  });

  it('says what runs in the background, without watchers, and counts Claude’s answer once it finishes as a turn', async () => {
    const events: string[] = [];
    const claude = start(events);
    claude.send('look in the background');
    await new Promise((r) => setTimeout(r, 600));
    claude.close();
    expect(await claude.ended).toBeNull();
    expect(events).toEqual(['turn', 'background: agent Find the callers', 'answered', 'turn', 'background: ', 'answered']);
  });

  it('ends with what Claude Code said when it fails', async () => {
    const claude = start([]);
    claude.send('crash');
    expect(await claude.ended).toBe('No conversation found with session ID: s1');
  });

  it('keeps Claude Code’s own error from the turn, like an expired login, rather than its exit code', async () => {
    const events: string[] = [];
    const claude = start(events);
    claude.send('login');
    const said = 'Failed to authenticate: OAuth session expired and could not be refreshed';
    expect(await claude.ended).toBe(said);
    expect(events).toEqual(['turn', `error: ${said}`]);
  });
});
