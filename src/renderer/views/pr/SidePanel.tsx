import type { PrPreview, PrSnapshot } from '../../../shared/model';
import { api, errorText } from '../../api';
import { Octicon } from '../../components/octicons';
import { Icon, PanelTitle, Skeleton, Spinner } from '../../components/ui';
import { useClaudeSettings } from '../../state/claude';
import { setSessionError, useClaudeView } from '../../state/sessions';
import { getPrUi, leaveCommits, panelMode, type PrUi, showSidePanel, type SidePanelTab, updateUi, usePrUi } from '../../state/ui';
import { ClaudeConversation } from './ClaudeConversation';
import { ConversationsPanel } from './ConversationsPanel';
import { PrDetails } from './Overview';
import { claudeMenuItems } from './viewMenus';

/** What the side panel shows: Claude only while Claude is on in Settings. */
function shownTab(ui: PrUi, claudeOn: boolean): SidePanelTab {
  return ui.panelTab === 'claude' && !claudeOn ? 'comments' : ui.panelTab;
}

function shows(ui: PrUi, claudeOn: boolean, tab: SidePanelTab): boolean {
  return panelMode(ui) === 'files' && ui.showPanel && shownTab(ui, claudeOn) === tab;
}

/** Whether the side panel is on screen showing `tab`, for the button that opens it. */
export function useSidePanelShows(key: string, tab: SidePanelTab): boolean {
  const ui = usePrUi(key);
  const claudeOn = useClaudeSettings((s) => s.enabled);
  return shows(ui, claudeOn, tab);
}

/** ⇧⌘A: show the side panel on `tab`, or close it when it already shows `tab`. */
export function toggleSidePanel(key: string, tab: SidePanelTab): void {
  if (shows(getPrUi(key), useClaudeSettings.getState().enabled, tab)) updateUi(key, { showPanel: false });
  else showSidePanel(key, tab);
}

/** Whether the side panel is on screen, whichever it shows. */
function isOpen(ui: PrUi): boolean {
  return panelMode(ui) === 'files' && ui.showPanel;
}

/** ⇧⌘C: show the side panel as you left it, comments or Claude, or hide it. Opens the Files view if needed. */
export function togglePanel(key: string): void {
  if (isOpen(getPrUi(key))) updateUi(key, { showPanel: false });
  else updateUi(key, (ui) => ({ showPanel: true, view: 'files', ...leaveCommits(ui) }));
}

/** The Overview's Details icon: show or hide the pull request's details beside it. */
export function toggleDetails(key: string): void {
  updateUi(key, (ui) => ({ showDetails: !ui.showDetails }));
}

/**
 * The right panel beside the Overview: the pull request's details (reviewers, checks, merge, what's linked, your review
 * and the checkout). There from the start, since they come with the pull request from GitHub.
 */
export function DetailsPanel({ pr, snapshot }: { pr: PrPreview; snapshot: PrSnapshot | undefined }) {
  return (
    <aside aria-label="Details panel" className="h-full flex flex-col bg-side">
      <PanelTitle title="Details" />
      <section aria-label="Details" className="flex-1 min-h-0 overflow-y-auto">
        <PrDetails pr={pr} snapshot={snapshot} />
      </section>
    </aside>
  );
}

/** Whether Claude is answering, has a question on its way, or something running in the background (its icon's sparkle twinkles). */
export function useClaudeWorking(key: string): boolean {
  const view = useClaudeView(key);
  return view !== undefined && (view.busy !== null || view.background.length > 0 || view.pending.some((p) => p.state !== 'failed'));
}

/**
 * The conversation's menu, in the Claude panel's title: start it over on a new session, or go on in a Claude Code
 * session of this repository (not while Claude works: what it's doing belongs to the session it's in); or open it in
 * Claude Desktop or Claude Code, once there's a session.
 */
function ConversationMenu({ prKey }: { prKey: string }) {
  const hasSession = Boolean(useClaudeView(prKey)?.sessionId);
  const working = useClaudeWorking(prKey);
  const open = async () => {
    const choice = await api.contextMenu([
      { id: 'new', label: 'New Conversation', enabled: hasSession && !working },
      { id: 'continue', label: 'Continue a Claude Code Session…', enabled: !working },
      'separator',
      ...claudeMenuItems(hasSession),
    ]);
    try {
      if (choice === 'new') await api.newClaudeConversation(prKey);
      if (choice === 'continue') updateUi(prKey, { showClaudeSessions: true });
      if (choice === 'open:desktop' || choice === 'open:terminal') await api.openClaudeIn(prKey, choice === 'open:desktop' ? 'desktop' : 'terminal');
    } catch (err) {
      setSessionError(prKey, errorText(err));
    }
  };
  return (
    <button
      type="button"
      aria-label="Conversation"
      aria-haspopup="menu"
      title="New conversation, continue a Claude Code session, or open this one in Claude Desktop or Claude Code"
      onClick={() => void open()}
      className="grid place-items-center w-7 h-7 rounded-md text-muted hover:text-fg hover:bg-raised cursor-pointer"
    >
      <Octicon name="kebab-horizontal" size={14} />
    </button>
  );
}

/** The review comments' place while the pull request is still being checked out: their filters and a few cards. */
function CommentsSkeleton() {
  const cards = [
    ['w-1/3', 'w-11/12', 'w-2/3'],
    ['w-2/5', 'w-4/5', 'w-1/2'],
    ['w-1/4', 'w-3/4', 'w-3/5'],
  ];
  return (
    <div className="flex flex-col gap-3 px-3 pt-2.5 overflow-hidden">
      <span className="sr-only">The review comments show once the pull request is checked out.</span>
      <div aria-hidden="true" className="flex items-center gap-2">
        <Skeleton className="w-24 h-[26px]" />
        <Skeleton className="w-32 h-[26px]" />
        <span className="flex-1" />
        <Skeleton className="w-7 h-7 flex-none" />
      </div>
      {cards.map(([title, first, second], i) => (
        <div key={i} aria-hidden="true" className="rounded-[9px] border border-line-2 overflow-hidden">
          <div className="flex items-center h-9 px-3 border-b border-line">
            <Skeleton className={`h-3 ${title}`} />
          </div>
          <div className="flex flex-col gap-2.5 px-3 py-3">
            <div className="flex items-center gap-2">
              <Skeleton className="w-[22px] h-[22px] rounded-full! flex-none" />
              <Skeleton className="w-20 h-3" />
            </div>
            <Skeleton className={`h-3 ${first}`} />
            <Skeleton className={`h-3 ${second}`} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** In place of a panel's view that needs the checkout, while the pull request is still being checked out. */
function StillLoading({ what }: { what: string }) {
  return (
    <div className="px-3 py-3 flex flex-col gap-1">
      <Spinner label="Loading…" />
      <span className="pl-5.5 text-[12px] text-muted">{what} show once the pull request is checked out.</span>
    </div>
  );
}

/**
 * The Files view's right-hand panel: the review comments, or the conversation with Claude when Claude is on, chosen in
 * the strip of icons beside it. Both stay mounted, so switching keeps your place and what you were typing.
 */
export function SidePanel({ pr, snapshot }: { pr: PrPreview; snapshot: PrSnapshot | undefined }) {
  const key = pr.key;
  const ui = usePrUi(key);
  const claudeOn = useClaudeSettings((s) => s.enabled);
  const tab = shownTab(ui, claudeOn);
  return (
    // data-side-panel: clicks in here (the Claude box) keep a text selection's context, see useTextSelectionContext.
    <aside aria-label="Side panel" data-side-panel className="h-full flex flex-col bg-side">
      <PanelTitle title={tab === 'claude' ? 'Claude' : 'Comments'}>
        {claudeOn && tab === 'claude' && (
          <ConversationMenu prKey={key} />
        )}
      </PanelTitle>
      <section aria-label="Comments" hidden={tab !== 'comments'} className="flex-1 min-h-0 flex flex-col">
        {snapshot ? <ConversationsPanel snapshot={snapshot} /> : <CommentsSkeleton />}
      </section>
      {claudeOn && (
        <section aria-label="Claude" hidden={tab !== 'claude'} className="flex-1 min-h-0 flex flex-col">
          {snapshot ? <ClaudeConversation snapshot={snapshot} shown={tab === 'claude'} /> : <StillLoading what="The conversation with Claude" />}
        </section>
      )}
    </aside>
  );
}
