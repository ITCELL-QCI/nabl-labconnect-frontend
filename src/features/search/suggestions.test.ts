import { describe, expect, it } from 'vitest';
import type { SearchSuggestion } from '@/contract';
import { highlightParts, suggestionMeta, suggestionSearchText } from './suggestions';

const suggestion = (over: Partial<SearchSuggestion>): SearchSuggestion => ({
  kind: 'test',
  label: 'Tensile strength',
  detail: null,
  labCount: 3,
  labId: null,
  ...over,
});

const marked = (label: string, query: string) =>
  highlightParts(label, query)
    .filter((part) => part.match)
    .map((part) => part.text);

describe('highlightParts', () => {
  it('marks a typed word where it starts a word, whatever the case', () => {
    expect(marked('Proof load and wedge tensile', 'TENS')).toEqual(['tens']);
    expect(marked('IS 1786:2008', 'is 1786')).toEqual(['IS', '1786']);
  });

  it('prefers the start of a word to the inside of one', () => {
    // "is" is inside "Analysis" too; the separate word "IS" wins.
    expect(marked('Analysis to IS 228', 'is')).toEqual(['IS']);
  });

  it('falls back to the inside of a word, and marks nothing for a typo', () => {
    expect(marked('Chloride', 'ride')).toEqual(['ride']);
    expect(marked('Tensile strength', 'tensil strenght')).toEqual(['Tensil']);
  });

  it('keeps the whole label, in order', () => {
    expect(highlightParts('Lead content', 'lead').map((p) => p.text).join('')).toBe('Lead content');
    expect(highlightParts('Lead content', '')).toEqual([{ text: 'Lead content', match: false }]);
  });
});

describe('suggestionSearchText', () => {
  it('searches for a test in a product with both, and for anything else by its label', () => {
    expect(suggestionSearchText(suggestion({ detail: 'TMT steel bars' }))).toBe('Tensile strength TMT steel bars');
    expect(suggestionSearchText(suggestion({ kind: 'standard', label: 'IS 1786:2008' }))).toBe('IS 1786:2008');
    expect(suggestionSearchText(suggestion({ kind: 'lab', label: 'Sigma Testing', detail: 'Ahmedabad', labCount: 1 }))).toBe('Sigma Testing');
  });
});

describe('suggestionMeta', () => {
  it('is the city of a lab and the number of labs of anything else', () => {
    expect(suggestionMeta(suggestion({ labCount: 1 }))).toBe('1 lab');
    expect(suggestionMeta(suggestion({ labCount: 4 }))).toBe('4 labs');
    expect(suggestionMeta(suggestion({ kind: 'lab', label: 'Sigma', detail: 'Ahmedabad', labCount: 1 }))).toBe('Ahmedabad');
  });
});
