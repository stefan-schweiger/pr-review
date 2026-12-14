import { create } from 'zustand';
import { api } from '../api';
import type { CheckoutMode, CodeSearchQuery } from '../../shared/model';
import { hasUnsavedText, unsentKey, type ComposerTarget } from './unsent';
import { moveToSlot } from './reorder';
import { setViewContext } from './viewContext';
import type { CommentSort } from '../views/pr/threadOrder';
import { choicesFor, NO_SAVED_VIEWS, parseSavedViews, rememberChoices, sameChoices, viewChoices, type SavedViews } from './viewMemory';

export type PrViewKind = 'overview' | 'files';
export type ContentTab = { id: 'changes'; kind: 'changes' } | { id: string; kind: 'file'; path: string; preview: boolean; changed: boolean };

export type { ComposerTarget } from './unsent';

/** What the Files view's side panel shows: the review comments, or the conversation with Claude. */
export type SidePanelTab = 'comments' | 'claude';

/** Which version of a diff ⌘F searches: the old one (deleted and unchanged lines), the new one (added and unchanged), or both. */
export type FindSide = 'both' | 'old' | 'new';

export interface PrUi {
  view: PrViewKind | null;
  tree: 'changed' | 'all';
  layout: 'split' | 'unified';
  showTree: boolean;
  /** The right panel beside the files (Files and Search), on `panelTab`: the comments or Claude. */
  showPanel: boolean;
  panelTab: SidePanelTab;
  /** The right panel beside the Overview: the pull request's details. */
  showDetails: boolean;
  scope: 'pr' | 'file';
  filter: 'open' | 'mine' | 'reply' | 'outdated' | 'resolved' | 'all';
  commentSort: CommentSort;
  contentTabs: ContentTab[];
  activeContent: string;
  composer: ComposerTarget | null;
  /** Something tried to close or replace an editor with unsaved text: it asks first, then goes on to `next`. */
  composerPrompt: { next: ComposerTarget | null } | null;
  focusPath: string | null;
  focusThread: string | null;
  /** Another element on a line to bring into view (a draft `draft-<id>`, an ask's marker `ask-<turn id>`). */
  focusElement: string | null;
  /** Bumped by every jump, so selecting the same file again scrolls back to it. */
  focusSeq: number;
  /** The file you went to (`focusPath`) has been marked viewed since: Hide viewed hides it again, like any other. */
  focusMarkedViewed: boolean;
  /** Files folded or unfolded by hand, by path, and the comments on code no longer in the PR (`STRAY_KEY` in FilesView). */
  collapsed: Record<string, boolean>;
  /** File tree folders opened or closed by hand; the rest follow `foldAll`, or else the tree's default. */
  folders: Record<string, boolean>;
  /** Expand all or Collapse all in the Files panel's header: every folder open or closed, except those changed since by hand. */
  foldAll: 'open' | 'closed' | null;
  openComments: Record<string, boolean>;
  showSubmit: boolean;
  /** The merge dialog. */
  showMerge: boolean;
  /** The output of background quick actions. */
  showRuns: boolean;
  /**
   * What the next question to Claude is about, shown over its box until it's sent or removed: a review thread ("Ask
   * Claude" on it), or a file (from its menu). `seq` focuses the box again.
   */
  claudeRef: { kind: 'thread'; threadId: string; seq: number } | { kind: 'file'; path: string; seq: number } | null;
  /** Claude finished while its conversation wasn't on screen: its icon's sparkle stays blue until you open it. */
  claudeAnswered: boolean;
  /** The dialog that lists Claude Code sessions to continue the conversation in. */
  showClaudeSessions: boolean;
  /** A question the Claude conversation should scroll to and highlight; `seq` repeats a jump to the same one. */
  focusAsk: { id: string; seq: number } | null;
  showVersions: boolean;
  /** The dialog that commits the checkout's changes (while contributing on the branch). */
  showCommit: boolean;
  /** The dialog that explains a switch to Review or Contribute before it happens. */
  confirmCheckout: CheckoutMode | null;
  /** The label of a comparison being switched to, until its file list arrives. */
  pendingCompare: string | null;
  /** The left panel: the file tree, Find in files, or the commits (which take the place of the diffs too). */
  sidebar: 'files' | 'search' | 'commits';
  search: CodeSearchQuery;
  /** Whether the "files to include / exclude" fields show. */
  searchDetails: boolean;
  /** Bumped by ⌘⇧F, so the search box takes focus again. */
  searchFocusSeq: number;
  /** Expand all (open) or Collapse all in the Search panel's header, for the results there; \`seq\` repeats it. */
  searchFold: { open: boolean; seq: number } | null;
  /** A line a file tab should show and select (a search result); `seq` repeats a jump to the same line. */
  focusLine: { path: string; line: number; seq: number } | null;
  /** ⌘F: find in the code on screen, in both versions of a diff or one. The query stays when the bar closes, like VS Code's. */
  find: { open: boolean; pattern: string; matchCase: boolean; wholeWord: boolean; regex: boolean; side: FindSide };
  /** Bumped by ⌘F, so the find box takes focus again. */
  findFocusSeq: number;
  /** ⌘G / ⇧⌘G and the bar's arrows: a step to the next or previous match. */
  findStep: { dir: 1 | -1; seq: number };
}

const DEFAULT_UI: PrUi = {
  view: null,
  tree: 'changed',
  layout: 'split',
  showTree: true,
  showPanel: true,
  panelTab: 'comments',
  showDetails: true,
  scope: 'pr',
  filter: 'open',
  commentSort: 'file',
  contentTabs: [{ id: 'changes', kind: 'changes' }],
  activeContent: 'changes',
  composer: null,
  composerPrompt: null,
  focusPath: null,
  focusThread: null,
  focusElement: null,
  focusSeq: 0,
  focusMarkedViewed: false,
  collapsed: {},
  folders: {},
  foldAll: null,
  openComments: {},
  showSubmit: false,
  showMerge: false,
  showRuns: false,
  claudeRef: null,
  claudeAnswered: false,
  showClaudeSessions: false,
  focusAsk: null,
  pendingCompare: null,
  sidebar: 'files',
  search: { pattern: '', matchCase: false, wholeWord: false, regex: false, include: '', exclude: '', scope: 'changed' },
  searchDetails: false,
  searchFocusSeq: 0,
  searchFold: null,
  focusLine: null,
  find: { open: false, pattern: '', matchCase: false, wholeWord: false, regex: false, side: 'both' },
  findFocusSeq: 0,
  findStep: { dir: 1, seq: 0 },
  showVersions: false,
  showCommit: false,
  confirmCheckout: null,
};

interface UiState {
  byKey: Record<string, PrUi>;
}

export const useUiStore = create<UiState>(() => ({ byKey: {} }));

/** Which view a pull request is in: the Overview until you choose another (`view` starts unset). */
export function prView(ui: Pick<PrUi, 'view'>): PrViewKind {
  return ui.view ?? 'overview';
}

const VIEWS_KEY = 'pr-views';
let savedViews: SavedViews | null = null;
/** Each pull request's view as it starts in this run, made once so it's the same object every time it's read. */
const startingUi = new Map<string, PrUi>();

function loadViews(): SavedViews {
  try {
    return parseSavedViews(localStorage.getItem(VIEWS_KEY));
  } catch {
    return NO_SAVED_VIEWS;
  }
}

/** A pull request's view before anything changed it in this run: as you left it, or set up like the last one. */
function initialUi(key: string): PrUi {
  let ui = startingUi.get(key);
  if (!ui) {
    savedViews ??= loadViews();
    ui = { ...DEFAULT_UI, ...choicesFor(savedViews, key) };
    startingUi.set(key, ui);
  }
  return ui;
}

/** Remembers how pull request `key`'s view is set up, for when it's opened again, and for the next new one. */
function rememberView(key: string, ui: PrUi): void {
  savedViews = rememberChoices(savedViews ?? loadViews(), key, viewChoices(ui), Date.now());
  try {
    localStorage.setItem(VIEWS_KEY, JSON.stringify(savedViews));
  } catch {
    return;
  }
}

export function usePrUi(key: string): PrUi {
  return useUiStore((s) => s.byKey[key] ?? initialUi(key));
}

export function getPrUi(key: string): PrUi {
  return useUiStore.getState().byKey[key] ?? initialUi(key);
}

/** Shows the side panel on `tab`, in the Files view. */
export function showSidePanel(key: string, tab: SidePanelTab): void {
  // The comments and Claude are beside the files: from the Overview or the commits, go there.
  updateUi(key, (ui) => ({ showPanel: true, panelTab: tab, view: 'files', ...leaveCommits(ui) }));
}

/** Show the side panel on `tab`, or close it when it already shows `tab`. */
export function toggleSidePanel(key: string, tab: SidePanelTab): void {
  const ui = getPrUi(key);
  if (sidePanelShows(ui, tab)) updateUi(key, { showPanel: false });
  else showSidePanel(key, tab);
}

/** Whether the side panel is on screen showing `tab`. */
export function sidePanelShows(ui: PrUi, tab: SidePanelTab): boolean {
  return panelMode(ui) === 'files' && ui.showPanel && ui.panelTab === tab;
}

/** "Ask Claude" on a review thread: the conversation, with the thread over its box for the next question. */
export function askAboutThread(key: string, threadId: string): void {
  setViewContext(key, { kind: 'thread', threadId });
  showSidePanel(key, 'claude');
  updateUi(key, (ui) => ({ claudeRef: { kind: 'thread', threadId, seq: (ui.claudeRef?.seq ?? 0) + 1 } }));
}

/** "Ask Claude" in a file's menu: the conversation, with the file over its box for the next question. */
export function askAboutFile(key: string, path: string): void {
  showSidePanel(key, 'claude');
  updateUi(key, (ui) => ({ claudeRef: { kind: 'file', path, seq: (ui.claudeRef?.seq ?? 0) + 1 } }));
}

/** Shows question `id` in the Claude conversation (from a line's marker). */
export function showAsk(key: string, id: string): void {
  showSidePanel(key, 'claude');
  updateUi(key, (ui) => ({ focusAsk: { id, seq: (ui.focusAsk?.seq ?? 0) + 1 } }));
}

export function updateUi(key: string, patch: Partial<PrUi> | ((ui: PrUi) => Partial<PrUi>)): void {
  const { byKey } = useUiStore.getState();
  const cur = byKey[key] ?? initialUi(key);
  const next = { ...cur, ...(typeof patch === 'function' ? patch(cur) : patch) };
  useUiStore.setState({ byKey: { ...byKey, [key]: next } });
  if (!sameChoices(cur, next)) rememberView(key, next);
}

/**
 * What the left side shows, which decides the right panel: the Overview has the details beside it, the files (and
 * Find in files) the comments and Claude, and the commits nothing.
 */
export function panelMode(ui: PrUi): 'overview' | 'commits' | 'files' {
  if (prView(ui) === 'overview') return 'overview';
  return ui.sidebar === 'commits' ? 'commits' : 'files';
}

/** The commits cover the tree and the diffs: going to a file or a thread shows the files again. */
export function leaveCommits(ui: PrUi): Partial<PrUi> {
  return ui.sidebar === 'commits' ? { sidebar: 'files', showTree: true } : {};
}

export function openFileTab(key: string, path: string, changed: boolean, preview: boolean): void {
  updateUi(key, (ui) => {
    const id = `file:${path}`;
    let tabs = ui.contentTabs;
    if (!tabs.some((t) => t.id === id)) {
      const withoutPreview = preview ? tabs.filter((t) => !(t.kind === 'file' && t.preview)) : tabs;
      tabs = [...withoutPreview, { id, kind: 'file', path, preview, changed }];
    } else if (!preview) {
      tabs = tabs.map((t) => (t.id === id && t.kind === 'file' ? { ...t, preview: false } : t));
    }
    return { contentTabs: tabs, activeContent: id, view: 'files', ...leaveCommits(ui) };
  });
}

/** Closes the given file tabs ("All changes" always stays); if the active tab goes, `fallback` becomes active. */
export function closeContentTabs(key: string, ids: readonly string[], fallback = 'changes'): void {
  updateUi(key, (ui) => {
    const tabs = ui.contentTabs.filter((t) => t.kind === 'changes' || !ids.includes(t.id));
    return { contentTabs: tabs, activeContent: tabs.some((t) => t.id === ui.activeContent) ? ui.activeContent : fallback };
  });
}

/** Opens a file at a line (a search result): its tab (a preview tab unless `pin`), scrolled to the line and selecting it. */
export function openAtLine(key: string, path: string, line: number, changed: boolean, pin: boolean): void {
  openFileTab(key, path, changed, !pin);
  updateUi(key, (ui) => ({ focusLine: { path, line, seq: (ui.focusLine?.seq ?? 0) + 1 } }));
}

/** ⌘⇧F: the Files view with the search sidebar, its box focused (and filled with `seed`, a selected bit of code). */
export function showSearch(key: string, seed?: string): void {
  updateUi(key, (ui) => ({
    view: 'files',
    showTree: true,
    sidebar: 'search',
    searchFocusSeq: ui.searchFocusSeq + 1,
    ...(seed ? { search: { ...ui.search, pattern: seed } } : {}),
  }));
}

/** ⌘F: the find bar over the code (in the Files view), focused, with `seed` (selected code) as its query. */
export function openFind(key: string, seed?: string): void {
  updateUi(key, (ui) => (ui.view === 'files' ? { find: { ...ui.find, open: true, ...(seed ? { pattern: seed } : {}) }, findFocusSeq: ui.findFocusSeq + 1 } : {}));
}

export function closeFind(key: string): void {
  updateUi(key, (ui) => ({ find: { ...ui.find, open: false } }));
}

/** To the next (1) or previous (-1) match, while the find bar is open. */
export function stepFind(key: string, dir: 1 | -1): void {
  updateUi(key, (ui) => (ui.find.open ? { findStep: { dir, seq: ui.findStep.seq + 1 } } : {}));
}

/** Drag reorder of the file tabs ("All changes" included). */
export function moveContentTab(key: string, from: number, slot: number): void {
  updateUi(key, (ui) => ({ contentTabs: moveToSlot(ui.contentTabs, from, slot) }));
}

export function closeContentTab(key: string, id: string): void {
  closeContentTabs(key, [id]);
}

/**
 * Opens a comment editor at `next`, or closes it with `null`. If the open editor has text that isn't in the review,
 * nothing changes yet: the editor asks (keep editing, discard, or add it) and then continues to `next`.
 */
export function requestComposer(key: string, next: ComposerTarget | null): void {
  const current = getPrUi(key).composer;
  const same = current && next && unsentKey(key, current) === unsentKey(key, next);
  if (current && !same && hasUnsavedText(key, current)) {
    updateUi(key, { composerPrompt: { next } });
    return;
  }
  updateUi(key, { composer: next, composerPrompt: null });
}

export function focusFile(key: string, path: string, threadId: string | null = null, elementId: string | null = null): void {
  // Going to a thread selects it (highlighted, and what the Claude box asks about), even when it was already the one.
  if (threadId) setViewContext(key, { kind: 'thread', threadId });
  updateUi(key, (ui) => ({ activeContent: 'changes', focusPath: path, focusThread: threadId, focusElement: elementId, focusSeq: ui.focusSeq + 1, focusMarkedViewed: false, view: 'files', ...leaveCommits(ui) }));
}

/**
 * Marks files viewed or not viewed. Hide viewed still lists the file you went to, so the jump has something to show;
 * marking that file viewed ends it, so it goes like any other.
 */
export function markViewed(key: string, paths: string[], viewed: boolean): Promise<void> {
  if (viewed) updateUi(key, (ui) => (ui.focusPath && paths.includes(ui.focusPath) ? { focusMarkedViewed: true } : {}));
  return api.setViewed(key, paths, viewed);
}

export interface ViewPrefs {
  hideViewed: boolean;
  hideResolved: boolean;
  onlyCommented: boolean;
  wordWrap: boolean;
  /** Find in files results: a flat list of files, or folders like the file tree. */
  searchView: 'list' | 'tree';
}

const DEFAULT_PREFS: ViewPrefs = { hideViewed: false, hideResolved: false, onlyCommented: false, wordWrap: false, searchView: 'list' };

const PREFS_KEY = 'view-prefs';

function loadPrefs(): ViewPrefs {
  try {
    return { ...DEFAULT_PREFS, ...(JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<ViewPrefs>) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export const usePrefs = create<ViewPrefs>(() => loadPrefs());

export function setPrefs(patch: Partial<ViewPrefs>): void {
  usePrefs.setState(patch);
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(usePrefs.getState()));
  } catch {
    return;
  }
}

const SUMMARY_PREFIX = 'summary:';

export function loadSummary(key: string): string {
  try {
    return localStorage.getItem(SUMMARY_PREFIX + key) ?? '';
  } catch {
    return '';
  }
}

export function saveSummary(key: string, text: string): void {
  try {
    localStorage.setItem(SUMMARY_PREFIX + key, text);
  } catch {
    return;
  }
}

export function appendToSummary(key: string, text: string): void {
  const cur = loadSummary(key);
  saveSummary(key, cur.trim() === '' ? text : `${cur.trimEnd()}\n\n${text}`);
}
