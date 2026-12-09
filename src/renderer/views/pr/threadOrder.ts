import type { ThreadView } from '../../../shared/model';
import { treeCompare } from './treeOrder';

/** The comments panel's order: by file and line, or by when each thread was started. */
export type CommentSort = 'file' | 'oldest' | 'newest';

/** When a thread was started: its first comment. */
const startedAt = (t: ThreadView) => t.comments[0]?.createdAt ?? '';

/**
 * Compares threads for the comments panel. By file and line, the file in view comes first; by date, threads started
 * together (in one review) keep the order of their files and lines.
 */
export function compareThreads(sort: CommentSort, currentPath: string | null): (a: ThreadView, b: ThreadView) => number {
  return (a, b) => {
    if (sort !== 'file' && startedAt(a) !== startedAt(b)) return (startedAt(a) < startedAt(b) ? -1 : 1) * (sort === 'newest' ? -1 : 1);
    if (a.anchor.path !== b.anchor.path) {
      if (sort === 'file' && (a.anchor.path === currentPath || b.anchor.path === currentPath)) return a.anchor.path === currentPath ? -1 : 1;
      return treeCompare(a.anchor.path, b.anchor.path);
    }
    return (a.anchor.line ?? 0) - (b.anchor.line ?? 0);
  };
}
