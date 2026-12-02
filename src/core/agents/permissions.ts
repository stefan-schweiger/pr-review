import { isAbsolute, relative } from 'node:path';
import type { ClaudePermissionAsk } from '../../shared/model';

/** A permission request as Claude Code sends it (a `can_use_tool` control request): the part the app shows. */
export interface PermissionRequest {
  tool_name: string;
  input?: Record<string, unknown>;
  display_name?: string;
  description?: string;
  decision_reason?: string;
}

const ANSI = /\x1b\[[0-9;]*[A-Za-z]/g;
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const clip = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const FILE_TOOLS = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'];

/**
 * What Claude asks to do, as the conversation shows it: a command with what it's for, a file to change (relative to
 * the checkout `cwd`), its plan, or another tool. Claude Code's reason (auto mode's safety check) comes without its
 * terminal colours.
 */
export function permissionAsk(id: string, request: PermissionRequest, cwd: string): ClaudePermissionAsk {
  const input = request.input ?? {};
  const reason = str(request.decision_reason).replace(ANSI, '').trim() || null;
  const tool = request.tool_name;
  if (tool === 'Bash') return { id, kind: 'command', tool, subject: str(input.command), detail: str(input.description) || null, reason };
  if (tool === 'ExitPlanMode') return { id, kind: 'plan', tool, subject: 'Plan', detail: str(input.plan) || null, reason };
  const file = str(input.file_path) || str(input.notebook_path);
  if (file && FILE_TOOLS.includes(tool)) {
    const inside = isAbsolute(file) && !relative(cwd, file).startsWith('..');
    return { id, kind: 'edit', tool, subject: inside ? relative(cwd, file) : file, detail: null, reason };
  }
  const detail = str(request.description) || (Object.keys(input).length > 0 ? clip(JSON.stringify(input), 300) : '');
  return { id, kind: 'tool', tool, subject: str(request.display_name) || tool, detail: detail || null, reason };
}
