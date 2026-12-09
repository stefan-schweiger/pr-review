import { describe, expect, it } from 'vitest';
import { buildConversation, contextTokens, type SessionLine } from '../../../src/core/agents/conversation';

let n = 0;
const user = (content: unknown, extra: Partial<SessionLine> = {}): SessionLine => ({ type: 'user', uuid: `u${++n}`, message: { role: 'user', content }, timestamp: '2026-11-26T08:00:00Z', ...extra });
const say = (text: string, stop = 'tool_use'): SessionLine => ({ type: 'assistant', uuid: `a${++n}`, message: { role: 'assistant', content: [{ type: 'text', text }], stop_reason: stop } });
const tool = (id: string, name: string, input: Record<string, unknown>): SessionLine => ({ type: 'assistant', uuid: `t${++n}`, message: { content: [{ type: 'tool_use', id, name, input }], stop_reason: 'tool_use' } });
const result = (id: string, text: string, isError = false): SessionLine => user([{ type: 'tool_result', tool_use_id: id, is_error: isError, content: [{ type: 'text', text }] }]);
const fromApp = (header: string, words: string) => `${header}\n\n${words}\n\n--- PR Review context ---\nPull request …`;

describe('buildConversation', () => {
  it('drops an offer the tool turned down, and shows the one Claude makes after it', () => {
    const offer = (id: string, question: string, label: string) => ({
      type: 'assistant',
      uuid: `a-${id}`,
      message: { content: [{ type: 'tool_use', id, name: 'mcp__pr-review__offer_choices', input: { question, choices: [{ label, prompt: 'Add it.' }, { label: 'No', prompt: null }] } }] },
    });
    const refused = (id: string) => ({ type: 'user', uuid: `r-${id}`, message: { content: [{ type: 'tool_result', tool_use_id: id, is_error: true, content: 'Not shown. Leave out "No"…' }] } });
    const [turnedDown] = buildConversation([user(fromApp('PR Review · request', 'Why here?')), offer('o1', 'Leave a comment?', 'Yes, leave a comment'), refused('o1'), say('Because it replaced a line.', 'end_turn')]);
    expect(turnedDown?.offer).toBeNull();
    const [again] = buildConversation([user(fromApp('PR Review · request', 'Why here?')), offer('o1', 'Leave a comment?', 'Yes'), refused('o1'), say('Because it replaced a line.'), offer('o2', 'Add this to your review?', 'Add as a review comment'), say('', 'end_turn')]);
    expect(again?.offer?.question).toBe('Add this to your review?');
  });

  it("reads PR Review's prompts back: what was asked, about which lines, and the answer with its steps and comments", () => {
    const [ex] = buildConversation([
      user(fromApp('PR Review · src/a.ts, new lines 3–5', 'Is this safe?')),
      tool('t1', 'Read', { file_path: 'src/a.ts' }),
      result('t1', 'file contents'),
      tool('t2', 'mcp__pr-review__add_draft', { path: 'src/a.ts', line: 5 }),
      result('t2', 'Added draft d-42 on src/a.ts:5. The user will review it in PR Review.'),
      tool('t3', 'mcp__pr-review__add_reply', { thread: 'PRRT_1', body: 'Fixed.' }),
      result('t3', 'Added reply r-7 to thread PRRT_1. It goes out in the thread when the user submits the review in PR Review.'),
      say('No: a null gets through.', 'end_turn'),
    ]);
    expect(ex).toMatchObject({
      asked: 'app',
      request: { kind: 'lines', prompt: 'Is this safe?', target: { path: 'src/a.ts', side: 'RIGHT', startLine: 3, endLine: 5 } },
      reply: 'No: a null gets through.',
      activity: ['Read src/a.ts', 'Added a draft on src/a.ts:5', 'Drafted a reply in a review thread'],
      draftIds: ['d-42', 'r-7'],
      done: true,
      at: '2026-11-26T08:00:00Z',
    });
  });

  it('shows prompts typed in Claude Desktop or Claude Code as asked elsewhere, with their whole text', () => {
    const [ex] = buildConversation([user('What does line 9 do?'), say('It checks the role.', 'end_turn')]);
    expect(ex).toMatchObject({ asked: 'elsewhere', request: { kind: 'prompt', prompt: 'What does line 9 do?', target: null }, reply: 'It checks the role.' });
  });

  it('is not done until Claude ends its turn, and marks a refused tool call', () => {
    const [ex] = buildConversation([user('Check it'), tool('t1', 'Bash', { command: 'gh api repos/x --method POST' }), result('t1', 'denied', true), say('Working on it…')]);
    expect(ex).toMatchObject({ done: false, activity: ['Ran gh api repos/x --method POST (rejected)'], reply: 'Working on it…' });
  });

  it('leaves out subagents’ messages, commands, and anything before the first prompt', () => {
    const conversation = buildConversation([
      say('(left from before)'),
      user('Review it'),
      { ...say('subagent notes'), parent_tool_use_id: 'task-1' },
      say('Two findings.', 'end_turn'),
      user('<command-name>/compact</command-name>'),
      say('(compacting)'),
    ]);
    expect(conversation.map((e) => [e.request.prompt, e.reply])).toEqual([['Review it', 'Two findings.']]);
  });

  it('adds what Claude says once its background agent has finished to the answer that started it, not done until then', () => {
    const notification = [
      '<task-notification>',
      '<task-id>a1</task-id>',
      '<tool-use-id>t1</tool-use-id>',
      '<status>completed</status>',
      '<summary>Agent "Find the callers" completed</summary>',
      '<result>Three callers.</result>',
      '</task-notification>',
    ].join('\n');
    const started = [
      user(fromApp('PR Review · request', 'Who calls getPermission?')),
      tool('t1', 'Agent', { description: 'Find the callers', subagent_type: 'Explore', run_in_background: 'true', prompt: '…' }),
      result('t1', 'Async agent launched successfully.'),
      say('An agent is looking; I’ll say when it’s done.', 'end_turn'),
    ];
    const [waiting] = buildConversation(started);
    expect(waiting).toMatchObject({ done: true, activity: ['Started an agent in the background: Find the callers'] });

    const back = buildConversation([...started, user(notification)]);
    expect(back).toHaveLength(1);
    expect(back[0]).toMatchObject({ done: false, activity: ['Started an agent in the background: Find the callers', 'Agent "Find the callers" completed'] });

    const answered = buildConversation([...started, user(notification), say('Three places call it: …', 'end_turn')]);
    expect(answered).toHaveLength(1);
    expect(answered[0]).toMatchObject({ done: true, reply: 'An agent is looking; I’ll say when it’s done.\n\nThree places call it: …' });
  });

  it('keeps a subagent’s report, or another session’s message, in the answer it arrived in, not as a prompt', () => {
    const report = '<agent-message from="a900cc4e">\n[Subagent hand-back] The text below is the final report of a subagent…\n  ## Findings\n</agent-message>';
    const [ex, ...rest] = buildConversation([
      user('Who calls it?'),
      say('Asking an agent.'),
      user(report, { isQueuedCommand: true }),
      say('It found three callers.', 'end_turn'),
      user('Another Claude session sent a message:\n<agent-message from="b12">\nHello\n</agent-message>'),
      say('Noted.', 'end_turn'),
    ]);
    expect(rest).toEqual([]);
    expect(ex).toMatchObject({
      request: { prompt: 'Who calls it?' },
      activity: ['A subagent reported back', 'Another Claude session sent a message'],
      reply: 'Asking an agent.\n\nIt found three callers.\n\nNoted.',
      done: true,
    });
  });

  it('describes a command run in the background, and one that finished without a summary', () => {
    const [ex] = buildConversation([
      user('Run the tests'),
      tool('t1', 'Bash', { command: 'npm test', run_in_background: true }),
      result('t1', 'Command running in background with ID: b1.'),
      say('Started.', 'end_turn'),
      user('<task-notification>\n<task-id>b1</task-id>\n<status>failed</status>\n</task-notification>'),
      say('They failed.', 'end_turn'),
    ]);
    expect(ex).toMatchObject({ activity: ['Started in the background: npm test', 'Something running in the background failed'], reply: 'Started.\n\nThey failed.', done: true });
  });

  it('reads the choices Claude offered at the end of its answer, and leaves the call out of what it did', () => {
    const offer = { question: 'Leave a comment about the five missing processors?', choices: [{ label: 'Yes, leave a comment', prompt: 'Yes, write that comment.' }, { label: 'No', prompt: null }] };
    const [ex] = buildConversation([user('Is the list complete?'), say('No: five are missing.'), tool('t9', 'mcp__pr-review__offer_choices', offer), result('t9', 'PR Review shows these as buttons…'), say('', 'end_turn')]);
    expect(ex).toMatchObject({ offer, activity: [], reply: 'No: five are missing.', done: true });
    const [broken] = buildConversation([user('x'), tool('t1', 'mcp__pr-review__offer_choices', { question: 'Huh?', choices: [{ label: '' }] })]);
    expect(broken?.offer).toBeNull();
  });

  it('shows an answer Claude wrote only in its thinking, once the turn is over, without its “[Ended turn…]” line', () => {
    const think = (thinking: string): SessionLine => ({ type: 'assistant', uuid: `th${thinking.length}`, message: { content: [{ type: 'thinking', thinking }], stop_reason: 'tool_use' } });
    const offer = { question: 'Add it?', choices: [{ label: 'Add as a comment', prompt: 'Add that as a review comment.' }] };
    const lines = [user('Is the list complete?'), think('Checking the processors first.'), think('No: five processors are missing from the list.'), tool('t9', 'mcp__pr-review__offer_choices', offer), result('t9', 'Shown as buttons…')];
    expect(buildConversation(lines)[0]).toMatchObject({ reply: '', done: false });
    const [ex] = buildConversation([...lines, say('[Ended turn with no further output]', 'end_turn')]);
    expect(ex).toMatchObject({ reply: 'No: five processors are missing from the list.', offer, done: true });
    const [said] = buildConversation([user('x'), think('Thinking.'), say('The answer.\n\n[Ended turn with no further output]', 'end_turn')]);
    expect(said?.reply).toBe('The answer.');
  });

  it('shows Claude Code’s own error, like an expired login, in the answer’s place rather than as Claude’s words', () => {
    const synthetic = (text: string): SessionLine => ({ type: 'assistant', uuid: `s${++n}`, message: { model: '<synthetic>', role: 'assistant', content: [{ type: 'text', text }], stop_reason: 'stop_sequence' } });
    const expired = 'Failed to authenticate: OAuth session expired and could not be refreshed';
    const [ex] = buildConversation([user('Is it safe?'), synthetic(expired)]);
    expect(ex).toMatchObject({ reply: '', failure: { kind: 'login', message: expired }, done: false });
    const [went] = buildConversation([user('x'), synthetic('API Error: Your computer went to sleep mid-response.'), say('Here it is.', 'end_turn')]);
    expect(went).toMatchObject({ reply: 'Here it is.', failure: null, done: true });
    const [cancelled] = buildConversation([user('x'), synthetic('No response requested.')]);
    expect(cancelled?.failure).toBeNull();
  });

  it('counts an answer as finished when the next question was queued into its turn, but not one you stopped', () => {
    const [first, second] = buildConversation([user('Is it safe?'), say('Yes.'), user('Where is it set?', { isQueuedCommand: true }), say('In the seed.', 'end_turn')]);
    expect([first?.done, first?.reply, second?.done]).toEqual([true, 'Yes.', true]);
    const stopped = buildConversation([user('Is it safe?'), say('Checking…'), user([{ type: 'text', text: '[Request interrupted by user]' }]), user('Never mind')]);
    expect(stopped.map((e) => [e.request.prompt, e.done])).toEqual([
      ['Is it safe?', false],
      ['Never mind', false],
    ]);
  });

  it('knows when Claude last wrote, for how long it worked', () => {
    const [ex] = buildConversation([user('Is it safe?'), { ...say('Yes.', 'end_turn'), timestamp: '2026-11-26T08:00:42Z' }]);
    expect([ex?.at, ex?.endedAt]).toEqual(['2026-11-26T08:00:00Z', '2026-11-26T08:00:42Z']);
  });

  it('reads the text of a prompt sent with an image', () => {
    const [ex] = buildConversation([user([{ type: 'image' }, { type: 'text', text: 'What is this?' }])]);
    expect(ex?.request.prompt).toBe('What is this?');
  });
});

describe('contextTokens', () => {
  const used = (usage: Record<string, number>, extra: Partial<SessionLine> = {}): SessionLine => ({ ...say('…'), message: { role: 'assistant', content: [], usage }, ...extra });

  it('is what Claude’s last call in the conversation read and wrote, not a subagent’s', () => {
    expect(contextTokens([user('Hi'), used({ input_tokens: 10, cache_read_input_tokens: 40_000, cache_creation_input_tokens: 2000, output_tokens: 500 }), used({ input_tokens: 90_000 }, { parent_tool_use_id: 'task' })])).toBe(42_510);
  });

  it('is null before Claude has answered', () => {
    expect(contextTokens([user('Hi')])).toBeNull();
  });
});
