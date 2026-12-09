import { describe, expect, it } from 'vitest';
import { choicesFor, NO_SAVED_VIEWS, parseSavedViews, rememberChoices } from '../../src/renderer/state/viewMemory';

describe('view memory', () => {
  const unified = { view: 'files', layout: 'unified', tree: 'all', filter: 'all', commentSort: 'oldest' } as const;

  it('opens a pull request as you left it, and a new one set up like the last, on the Overview', () => {
    const saved = rememberChoices(NO_SAVED_VIEWS, 'github.com/acme/demo#1', unified, 1);
    expect(choicesFor(saved, 'github.com/acme/demo#1')).toEqual(unified);
    expect(choicesFor(saved, 'github.com/acme/demo#2')).toEqual({ layout: 'unified', tree: 'all', filter: 'all', commentSort: 'oldest' });
    const later = rememberChoices(saved, 'github.com/acme/demo#2', { layout: 'split' }, 2);
    expect(choicesFor(later, 'github.com/acme/demo#1')).toEqual(unified);
    expect(choicesFor(later, 'github.com/acme/demo#3')).toEqual({ layout: 'split' });
  });

  it('reads back what it stored, and leaves out what it doesn’t know', () => {
    const saved = rememberChoices(NO_SAVED_VIEWS, 'k', unified, 1);
    expect(parseSavedViews(JSON.stringify(saved))).toEqual(saved);
    const odd = JSON.stringify({ last: { layout: 'sideways', tree: 'all', zoom: 2 }, byPr: { k: { at: 1, choices: { showTree: 'yes', scope: 'file' } }, bad: 3 } });
    expect(parseSavedViews(odd)).toEqual({ last: { tree: 'all' }, byPr: { k: { at: 1, choices: { scope: 'file' } } } });
    expect(parseSavedViews('not json')).toEqual(NO_SAVED_VIEWS);
    expect(parseSavedViews(null)).toEqual(NO_SAVED_VIEWS);
  });

  it('forgets the pull requests opened longest ago past 200', () => {
    let saved = NO_SAVED_VIEWS;
    for (let i = 0; i < 205; i++) saved = rememberChoices(saved, `pr${i}`, { layout: 'unified' }, i);
    expect(Object.keys(saved.byPr)).toHaveLength(200);
    expect(saved.byPr.pr4).toBeUndefined();
    expect(saved.byPr.pr5).toBeDefined();
  });
});
