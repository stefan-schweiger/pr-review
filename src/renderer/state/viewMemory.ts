/**
 * The view choices remembered for each pull request, with the values each may take (a value saved by another version
 * that isn't one of them is left out). They are fields of `PrUi`, which spreads them over its defaults. (No import of
 * `ui.ts` here: it needs the DOM, and this is unit-tested in Node.)
 */
const CHOICES = {
  view: ['overview', 'files'],
  layout: ['split', 'unified'],
  tree: ['changed', 'all'],
  showTree: [true, false],
  showPanel: [true, false],
  panelTab: ['comments', 'claude'],
  showDetails: [true, false],
  scope: ['pr', 'file'],
  filter: ['open', 'mine', 'reply', 'outdated', 'resolved', 'all'],
  commentSort: ['file', 'oldest', 'newest'],
} as const;

type ChoiceKey = keyof typeof CHOICES;
const KEYS = Object.keys(CHOICES) as ChoiceKey[];

/** How a pull request's view is set up: Split or Unified, Changed or All files, the side panel and its filter… */
export type ViewChoices = { -readonly [K in ChoiceKey]?: (typeof CHOICES)[K][number] };

/** A view state with these choices (`PrUi`). */
type WithChoices = { [K in ChoiceKey]: unknown };

/** The choices for each pull request opened (with when, to forget the oldest), and the ones made last. */
export interface SavedViews {
  last: ViewChoices;
  byPr: Record<string, { at: number; choices: ViewChoices }>;
}

export const NO_SAVED_VIEWS: SavedViews = { last: {}, byPr: {} };

/** How many pull requests' choices are kept. */
const MAX_PRS = 200;

/** The choices in a pull request's view state. */
export function viewChoices(ui: WithChoices): ViewChoices {
  return valid(ui);
}

/** Whether two view states have the same choices, so there's nothing new to remember. */
export function sameChoices(a: WithChoices, b: WithChoices): boolean {
  return KEYS.every((k) => a[k] === b[k]);
}

/**
 * The choices pull request `key` opens with: as you left it, or for one opened for the first time, as you set up the
 * last one, but on the Overview, where a new pull request starts.
 */
export function choicesFor(saved: SavedViews, key: string): ViewChoices {
  const own = saved.byPr[key];
  if (own) return valid(own.choices);
  const { view: _view, ...last } = valid(saved.last);
  return last;
}

/** `saved` with `choices` as pull request `key`'s and the last ones made; the oldest pull requests go past the limit. */
export function rememberChoices(saved: SavedViews, key: string, choices: ViewChoices, now: number): SavedViews {
  const byPr = { ...saved.byPr, [key]: { at: now, choices } };
  const keys = Object.keys(byPr);
  if (keys.length > MAX_PRS) {
    for (const old of keys.sort((a, b) => byPr[a]!.at - byPr[b]!.at).slice(0, keys.length - MAX_PRS)) delete byPr[old];
  }
  return { last: choices, byPr };
}

/** What was stored, or nothing remembered when it can't be read. */
export function parseSavedViews(raw: string | null): SavedViews {
  try {
    const parsed: unknown = JSON.parse(raw ?? 'null');
    if (!parsed || typeof parsed !== 'object') return NO_SAVED_VIEWS;
    const { last, byPr } = parsed as { last?: unknown; byPr?: unknown };
    const entries = byPr && typeof byPr === 'object' ? Object.entries(byPr as Record<string, unknown>) : [];
    return {
      last: valid(last),
      byPr: Object.fromEntries(
        entries.flatMap(([k, v]) => {
          const e = v as { at?: unknown; choices?: unknown } | null;
          return e && typeof e === 'object' && typeof e.at === 'number' ? [[k, { at: e.at, choices: valid(e.choices) }]] : [];
        }),
      ),
    };
  } catch {
    return NO_SAVED_VIEWS;
  }
}

/** The known choices in `value`, with values they may take. */
function valid(value: unknown): ViewChoices {
  const out: Record<string, unknown> = {};
  if (value && typeof value === 'object') {
    for (const k of KEYS) {
      const v = (value as Record<string, unknown>)[k];
      if ((CHOICES[k] as readonly unknown[]).includes(v)) out[k] = v;
    }
  }
  return out as ViewChoices;
}
