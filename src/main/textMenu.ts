import type { MenuItemConstructorOptions } from 'electron';

/** What a right-click was on, as Electron's `context-menu` event describes it: the part the text menu needs. */
export interface TextMenuParams {
  isEditable: boolean;
  selectionText: string;
  misspelledWord: string;
  dictionarySuggestions: string[];
  editFlags: { canCut: boolean; canCopy: boolean; canPaste: boolean; canSelectAll: boolean };
}

/** Fixing a misspelled word: replace it with a suggestion, or add it to the dictionary. */
export interface Spelling {
  replace(word: string): void;
  learn(word: string): void;
}

/**
 * The menu a right-click shows, as in Chrome: in a text box the spelling suggestions and Add to Dictionary on a
 * misspelled word, then Cut, Copy, Paste and Select All; on text selected anywhere else (a comment, the code) Copy.
 * Nothing elsewhere. The app's own menus (a file's, a tab's) open from the page instead and stop this one.
 */
export function textMenuItems(p: TextMenuParams, spelling: Spelling): MenuItemConstructorOptions[] {
  if (!p.isEditable) return p.selectionText.trim() ? [{ role: 'copy' }] : [];
  const word = p.misspelledWord;
  const suggestions: MenuItemConstructorOptions[] =
    p.dictionarySuggestions.length > 0 ? p.dictionarySuggestions.map((s) => ({ label: s, click: () => spelling.replace(s) })) : [{ label: 'No Guesses Found', enabled: false }];
  const spellingItems: MenuItemConstructorOptions[] = word ? [...suggestions, { type: 'separator' }, { label: 'Add to Dictionary', click: () => spelling.learn(word) }, { type: 'separator' }] : [];
  return [
    ...spellingItems,
    { role: 'cut', enabled: p.editFlags.canCut },
    { role: 'copy', enabled: p.editFlags.canCopy },
    { role: 'paste', enabled: p.editFlags.canPaste },
    { type: 'separator' },
    { role: 'selectAll', enabled: p.editFlags.canSelectAll },
  ];
}
