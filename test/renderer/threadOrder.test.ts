import { describe, expect, it } from 'vitest';
import type { ThreadView } from '../../src/shared/model';
import { compareThreads } from '../../src/renderer/views/pr/threadOrder';

/** Just what the order reads: the anchor and the first comment's date. */
const thread = (id: string, path: string, line: number, createdAt: string) => ({ id, anchor: { path, line }, comments: [{ createdAt }] }) as unknown as ThreadView;

describe('compareThreads', () => {
  const threads = [
    thread('b9', 'src/b.ts', 9, '2026-11-03T10:00:00Z'),
    thread('a5', 'src/a.ts', 5, '2026-11-01T10:00:00Z'),
    thread('b2', 'src/b.ts', 2, '2026-11-02T10:00:00Z'),
    thread('a1', 'src/a.ts', 1, '2026-11-02T10:00:00Z'),
  ];
  const order = (sort: Parameters<typeof compareThreads>[0], current: string | null = null) => [...threads].sort(compareThreads(sort, current)).map((t) => t.id);

  it('sorts by file and line, with the file in view first', () => {
    expect(order('file')).toEqual(['a1', 'a5', 'b2', 'b9']);
    expect(order('file', 'src/b.ts')).toEqual(['b2', 'b9', 'a1', 'a5']);
  });

  it('sorts by when each thread was started; threads started together keep the file order', () => {
    expect(order('oldest')).toEqual(['a5', 'a1', 'b2', 'b9']);
    expect(order('newest')).toEqual(['b9', 'a1', 'b2', 'a5']);
    expect(order('oldest', 'src/b.ts')).toEqual(['a5', 'a1', 'b2', 'b9']);
  });
});
