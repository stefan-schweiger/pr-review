import { useEffect, useRef, useState } from 'react';
import type { Draft, PrSnapshot } from '../../shared/model';
import { api, errorText } from '../api';
import { Avatar, Badge, Button, cx, Segmented } from '../components/ui';
import { askPrefix } from '../../shared/agents';
import { askClaude, useClaudeSettings } from '../state/claude';
import { requestComposer, updateUi, usePrUi } from '../state/ui';
import { readUnsent, unsentKey, writeUnsent, type ComposerTarget } from '../state/unsent';
import { CommentBody } from './CommentBody';
import { treeCompare } from '../views/pr/treeOrder';

function newDraftId(): string {
  return `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

/** Text typed into a comment editor but never added to the review: it stays on this machine and is never sent. */
export interface UnsentComment {
  storageKey: string;
  text: string;
  /** Where to reopen it; an edit of an existing draft carries its `draftId`. */
  target: ComposerTarget;
}

/** Unfinished comments for a PR, so Submit review can say they aren't part of it. */
export function unsentComments(prKey: string, drafts: readonly Draft[]): UnsentComment[] {
  const prefix = `composer:${prKey}:`;
  const out: UnsentComment[] = [];
  let keys: string[] = [];
  try {
    keys = Object.keys(localStorage).filter((k) => k.startsWith(prefix));
  } catch {
    return [];
  }
  for (const storageKey of keys) {
    const text = readUnsent(storageKey) ?? '';
    if (!text.trim()) continue;
    const rest = storageKey.slice(prefix.length);
    const draft = drafts.find((d) => d.id === rest);
    if (draft) {
      out.push({ storageKey, text, target: { path: draft.path, side: draft.side, startLine: draft.startLine ?? draft.line, endLine: draft.line, draftId: draft.id, body: draft.body } });
      continue;
    }
    const m = /^(.*):(LEFT|RIGHT):(\d+)-(\d+)$/.exec(rest);
    if (m) out.push({ storageKey, text, target: { path: m[1]!, side: m[2] as ComposerTarget['side'], startLine: Number(m[3]), endLine: Number(m[4]) } });
  }
  return out.sort((a, b) => treeCompare(a.target.path, b.target.path) || a.target.endLine - b.target.endLine);
}

export function discardUnsent(storageKey: string): void {
  writeUnsent(storageKey, null);
}

export function Composer({ snapshot, target }: { snapshot: PrSnapshot; target: ComposerTarget }) {
  const storeKey = unsentKey(snapshot.key, target);
  const [body, setBody] = useState(() => readUnsent(storeKey) ?? target.body ?? '');
  const [error, setError] = useState<string | null>(null);
  const prompt = usePrUi(snapshot.key).composerPrompt;
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => writeUnsent(storeKey, body === (target.body ?? '') ? null : body), [storeKey, body, target.body]);
  // autoFocus only works on a line that already has comments: on any other, the diff gives the editor its place a frame
  // or two later, and until then it can't take the focus. So try again for a few frames, unless you've gone on to
  // something else since it opened.
  useEffect(() => {
    const before = document.activeElement;
    let frame = 0;
    let tries = 0;
    const focus = () => {
      const el = box.current;
      const active = document.activeElement;
      if (!el || active === el || (active !== before && active !== document.body)) return;
      el.focus();
      if (document.activeElement !== el && ++tries < 10) frame = requestAnimationFrame(focus);
    };
    frame = requestAnimationFrame(focus);
    return () => cancelAnimationFrame(frame);
  }, []);
  // When something tries to close or replace this editor, bring it (and the question) into view.
  useEffect(() => {
    if (prompt) root.current?.scrollIntoView({ block: 'nearest' });
  }, [prompt]);
  const isDraftEdit = target.draftId !== undefined;
  const claudeOn = useClaudeSettings((s) => s.enabled);
  // Comment, or ask Claude about these lines; typing "/ask " or "/claude " at the start switches to asking. On lines
  // GitHub can't take a comment on, it only asks.
  const askOnly = target.askOnly === true;
  const canChoose = claudeOn && !isDraftEdit && !askOnly;
  const [mode, setMode] = useState<'comment' | 'ask'>('comment');
  const asking = askOnly || (mode === 'ask' && canChoose);
  const onText = (text: string) => {
    const asked = canChoose ? askPrefix(text) : null;
    if (asked !== null && /^\s*\/(ask|claude)\s/i.test(text)) {
      setMode('ask');
      setBody(asked);
    } else setBody(text);
  };
  const ask = async () => {
    if (!body.trim()) return;
    await askClaude(snapshot.key, { kind: 'lines', prompt: body, target: { path: target.path, side: target.side, startLine: target.startLine, endLine: target.endLine, ...(target.local ? { local: true } : {}) } }, false);
    finish();
  };
  const send = () => void (asking ? ask() : save());
  /** Ends this editor and opens whatever was waiting (another line, or nothing). */
  const finish = () => {
    writeUnsent(storeKey, null);
    updateUi(snapshot.key, { composer: prompt?.next ?? null, composerPrompt: null });
  };
  const save = async () => {
    if (!body.trim()) return;
    const existing = target.draftId ? snapshot.drafts.find((d) => d.id === target.draftId) : undefined;
    const draft: Draft = {
      id: target.draftId ?? newDraftId(),
      path: target.path,
      subject: 'line',
      side: target.side,
      line: target.endLine,
      body,
      headOid: snapshot.details.headRefOid,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      ...(target.startLine !== target.endLine ? { startLine: target.startLine } : {}),
      // No `origin`: once you edit an agent's draft, it's yours (and agents can't change it any more).
    };
    try {
      await api.saveDraft(snapshot.key, draft);
      finish();
    } catch (err) {
      setError(errorText(err));
    }
  };
  const range = target.startLine === target.endLine ? `line ${target.endLine}` : `lines ${target.startLine}–${target.endLine}`;
  const hint = askOnly
    ? `⌘⏎ sends it to Claude. GitHub can’t take a comment on ${target.startLine === target.endLine ? 'this line' : 'these lines'}.`
    : asking
      ? '⌘⏎ sends it to Claude; a comment it writes goes into your review here'
      : `⌘⏎ or “${isDraftEdit ? 'Save draft' : 'Add review comment'}” puts it in your review`;
  return (
    <div ref={root} className="max-w-[680px] rounded-[9px] bg-raised border border-accent overflow-hidden font-sans text-comment">
      <div className={cx('flex items-center gap-2 px-3 border-b border-line-2 text-muted text-[12px]', canChoose ? 'py-1.5' : 'py-2')}>
        <span className="flex-1">
          {asking ? 'Ask about' : 'New comment on'} {target.side === 'LEFT' ? 'old ' : ''}
          {range}
        </span>
        {canChoose && (
          <Segmented<'comment' | 'ask'>
            label="Comment or ask"
            size="sm"
            value={asking ? 'ask' : 'comment'}
            onChange={setMode}
            options={[
              { value: 'comment', label: 'Comment' },
              { value: 'ask', label: 'Ask Claude' },
            ]}
          />
        )}
      </div>
      <div className="p-3 flex flex-col gap-2">
        <textarea
          ref={box}
          autoFocus
          value={body}
          onChange={(e) => onText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send();
            if (e.key === 'Escape') {
              e.stopPropagation();
              requestComposer(snapshot.key, null);
            }
          }}
          placeholder={
            asking
              ? `Ask Claude about these lines, e.g. “Does this break our guidelines? If so, write a comment here.”`
              : `Leave a comment (Markdown, \`\`\`suggestion blocks supported)${canChoose ? '; start with /ask to ask instead' : ''}`
          }
          // Grows with what's typed, wrapped lines too, from 4 lines up to 14; then it scrolls.
          className="resize-none field-sizing-content min-h-[calc(4lh_+_18px)] max-h-[calc(14lh_+_18px)] px-2.5 py-2 rounded-[7px] bg-side border border-line-2 focus:border-accent outline-none"
        />
        {error && <div className="text-del text-[12px]">{error}</div>}
        {prompt ? (
          <div role="alertdialog" aria-label="Unsaved comment" className="flex flex-wrap items-center gap-2 px-3 py-2 -mx-3 -mb-3 bg-warn-bg border-t border-warn-line">
            <span className="text-warn text-[12.5px] font-semibold">{asking ? 'Your question isn’t sent to Claude yet.' : isDraftEdit ? 'Your changes to this draft aren’t saved.' : 'This comment isn’t in your review yet.'}</span>
            <span className="flex-1" />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                updateUi(snapshot.key, { composerPrompt: null });
                box.current?.focus();
              }}
            >
              Keep editing
            </Button>
            <Button size="sm" variant="danger" onClick={finish}>
              {isDraftEdit ? 'Discard changes' : 'Discard'}
            </Button>
            <Button size="sm" variant="primary" disabled={!body.trim()} onClick={send}>
              {asking ? 'Ask Claude' : isDraftEdit ? 'Save draft' : 'Add review comment'}
            </Button>
          </div>
        ) : (
          // Right-aligned, so in an editor too narrow for the hint beside them, the buttons wrap under it.
          <div className="flex flex-wrap items-center justify-end gap-2">
            <span className="mr-auto text-[11.5px] text-muted">{hint}</span>
            <Button size="sm" variant="ghost" onClick={finish}>
              Discard
            </Button>
            <Button size="sm" variant="primary" disabled={!body.trim()} onClick={send}>
              {asking ? 'Ask Claude' : isDraftEdit ? 'Save draft' : 'Add review comment'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export function DraftCard({ snapshot, draft }: { snapshot: PrSnapshot; draft: Draft }) {
  const range = draft.startLine !== undefined ? `Lines ${draft.startLine}–${draft.line}` : `Line ${draft.line}`;
  const edit = () => requestComposer(snapshot.key, { path: draft.path, side: draft.side, startLine: draft.startLine ?? draft.line, endLine: draft.line, draftId: draft.id, body: draft.body });
  return (
    <div id={`draft-${draft.id}`} className="max-w-[680px] rounded-[9px] bg-raised border border-info-line overflow-hidden font-sans text-comment">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-line-2">
        <span className="font-semibold whitespace-nowrap">{range}</span>
        <Badge tone="info">{draft.origin ? `Draft · from ${draft.origin.agent}` : 'Draft · not posted yet'}</Badge>
        {draft.unplaceable && <Badge tone="bad">Line changed in a new push · move or delete</Badge>}
        <span className="flex-1" />
        <Button size="sm" onClick={edit} title={draft.origin ? `Once you edit it, it's your comment (${draft.origin.agent} can't change it any more)` : undefined}>
          Edit
        </Button>
        <Button size="sm" onClick={() => void api.deleteDraft(snapshot.key, draft.id)}>
          Delete
        </Button>
      </div>
      <div className="flex gap-2.5 px-3 py-2.5">
        {draft.origin ? <AgentAvatar name={draft.origin.agent} /> : <Avatar login={snapshot.viewer} url={snapshot.viewerAvatarUrl} size={26} />}
        <CommentBody snapshot={snapshot} draft={draft} />
      </div>
    </div>
  );
}

/** The agent's initial in a circle, where your avatar would be. */
export function AgentAvatar({ name, size = 26 }: { name: string; size?: number }) {
  return (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-full bg-warn-bg text-warn font-bold" style={{ width: size, height: size, fontSize: size * 0.46 }}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
