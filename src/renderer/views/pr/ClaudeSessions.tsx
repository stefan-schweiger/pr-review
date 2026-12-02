import { useEffect, useState } from 'react';
import type { ClaudeSessionSummary, PrSnapshot } from '../../../shared/model';
import { api, errorText } from '../../api';
import { Badge, Button, ErrorBox, Icon, Spinner, timeAgo } from '../../components/ui';
import { useClaudeView } from '../../state/sessions';
import { showSidePanel, updateUi } from '../../state/ui';

/** Where a session ran, said short: this pull request's worktree, or the folder's name. */
function place(folder: string | null, worktree: string): string | null {
  if (!folder) return null;
  return folder === worktree ? 'this worktree' : (folder.split('/').filter(Boolean).at(-1) ?? folder);
}

/**
 * Continue a Claude Code session…: Claude Code's sessions for the pull request's repository, from its clone and every
 * worktree, newest first. Continue goes on in the session itself, so it stays one conversation wherever it's open;
 * Fork goes on in a copy and leaves the session as it was. The conversation it leaves stays in Claude Code.
 */
export function ClaudeSessionsDialog({ snapshot }: { snapshot: PrSnapshot }) {
  const key = snapshot.key;
  const current = useClaudeView(key)?.sessionId ?? null;
  const [sessions, setSessions] = useState<ClaudeSessionSummary[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const close = () => updateUi(key, { showClaudeSessions: false });
  useEffect(() => {
    api.claudeSessions(key).then(setSessions, (err: unknown) => {
      setError(errorText(err));
      setSessions([]);
    });
  }, [key]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const go = (id: string, fork: boolean) => {
    setBusy(`${id}:${fork ? 'fork' : 'continue'}`);
    setError(null);
    api.continueClaudeSession(key, id, fork).then(
      () => {
        close();
        showSidePanel(key, 'claude');
      },
      (err: unknown) => {
        setError(errorText(err));
        setBusy(null);
      },
    );
  };
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div role="dialog" aria-labelledby="sessions-h" className="w-[600px] max-w-[calc(100vw-32px)] max-h-[calc(100vh-64px)] flex flex-col rounded-xl bg-raised border border-line-2 shadow-2xl overflow-hidden">
        <div className="flex items-start gap-2.5 px-4 py-3.5 border-b border-line-2">
          <div className="flex-1 min-w-0 flex flex-col gap-0.5">
            <h2 id="sessions-h" className="text-[15px] font-bold text-strong">
              Continue a Claude Code session
            </h2>
            <span className="text-[12px] text-muted">
              {snapshot.ref.owner}/{snapshot.ref.repo}’s sessions, from your clone and its worktrees. The conversation you leave stays in Claude Code.
            </span>
          </div>
          <button type="button" aria-label="Close" onClick={close} className="grid place-items-center w-[26px] h-[26px] flex-none rounded-md text-muted hover:text-fg cursor-pointer">
            <Icon name="close" size={13} />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto">
          {sessions === null ? (
            <div className="px-4 py-3">
              <Spinner label="Reading Claude Code’s sessions…" />
            </div>
          ) : sessions.length === 0 ? (
            !error && <div className="px-4 py-3 text-[12.5px] text-muted">Claude Code has no sessions for this repository yet.</div>
          ) : (
            <ul aria-label="Claude Code sessions" className="flex flex-col">
              {sessions.map((s, i) => {
                const where = place(s.folder, snapshot.worktree.path);
                return (
                  <li key={s.id} className={i > 0 ? 'flex items-center gap-3 px-4 py-2.5 border-t border-line' : 'flex items-center gap-3 px-4 py-2.5'}>
                    <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                      <span className="text-[13px] text-fg truncate" title={s.title}>
                        {s.title}
                      </span>
                      <span className="text-[11.5px] text-muted truncate" title={s.folder ?? undefined}>
                        {[s.branch && `on ${s.branch}`, where && `in ${where}`, timeAgo(new Date(s.changedAt).toISOString())].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    {s.id === current ? (
                      <Badge tone="info">This conversation</Badge>
                    ) : (
                      <>
                        <Button size="sm" disabled={busy !== null} title="Go on in this session: it stays one conversation, here and wherever else it’s open" onClick={() => go(s.id, false)}>
                          {busy === `${s.id}:continue` ? 'Continuing…' : 'Continue'}
                        </Button>
                        <Button size="sm" variant="ghost" disabled={busy !== null} title="Go on in a copy of this session: the original stays as it is" onClick={() => go(s.id, true)}>
                          {busy === `${s.id}:fork` ? 'Forking…' : 'Fork'}
                        </Button>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {error && (
            <div className="px-4 pb-3 pt-1">
              <ErrorBox message={error} />
            </div>
          )}
        </div>
        <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-line-2">
          <Button onClick={close}>Close</Button>
        </div>
      </div>
    </div>
  );
}
