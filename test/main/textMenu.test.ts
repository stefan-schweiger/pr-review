import { describe, expect, it, vi } from 'vitest';
import { textMenuItems, type TextMenuParams } from '../../src/main/textMenu';

const flags = { canCut: true, canCopy: true, canPaste: true, canSelectAll: true };
const box: TextMenuParams = { isEditable: true, selectionText: '', misspelledWord: '', dictionarySuggestions: [], editFlags: flags };
const spelling = () => ({ replace: vi.fn(), learn: vi.fn() });
const shown = (items: ReturnType<typeof textMenuItems>) => items.map((i) => i.label ?? i.role ?? i.type);

describe('the right-click menu', () => {
  it('offers Cut, Copy, Paste and Select All in a text box, each only when it can do something', () => {
    const items = textMenuItems({ ...box, editFlags: { ...flags, canCut: false, canCopy: false } }, spelling());
    expect(shown(items)).toEqual(['cut', 'copy', 'paste', 'separator', 'selectAll']);
    expect(items.map((i) => i.enabled)).toEqual([false, false, true, undefined, true]);
  });

  it('puts spelling suggestions and Add to Dictionary first on a misspelled word, and they fix it', () => {
    const fix = spelling();
    const items = textMenuItems({ ...box, misspelledWord: 'teh', dictionarySuggestions: ['the', 'tech'] }, fix);
    expect(shown(items)).toEqual(['the', 'tech', 'separator', 'Add to Dictionary', 'separator', 'cut', 'copy', 'paste', 'separator', 'selectAll']);
    items[1]!.click?.({} as never, undefined, {} as never);
    expect(fix.replace).toHaveBeenCalledWith('tech');
    items[3]!.click?.({} as never, undefined, {} as never);
    expect(fix.learn).toHaveBeenCalledWith('teh');
  });

  it('says when there are no suggestions', () => {
    const items = textMenuItems({ ...box, misspelledWord: 'qwzx' }, spelling());
    expect(items[0]).toEqual({ label: 'No Guesses Found', enabled: false });
  });

  it('offers Copy on text selected outside a text box, and nothing where nothing is selected', () => {
    expect(shown(textMenuItems({ ...box, isEditable: false, selectionText: 'retryPolicy' }, spelling()))).toEqual(['copy']);
    expect(textMenuItems({ ...box, isEditable: false, selectionText: '  ' }, spelling())).toEqual([]);
  });
});
