/**
 * The search box's suggestions (`GET /search/suggest`): what each kind is called, what choosing one
 * searches for, and which parts of a label to show in bold.
 */
import type { SearchSuggestion, SearchSuggestionKind } from '@/contract';
import { plural } from '@/lib/format';

export const SUGGESTION_KIND_LABELS: Record<SearchSuggestionKind, string> = {
  test: 'Test',
  product: 'Product',
  standard: 'Standard',
  lab: 'Lab',
};

/** Wait this long after the last key before asking for suggestions. */
export const SUGGEST_DEBOUNCE_MS = 200;

/** The search text a chosen suggestion stands for: a test for a product searches for both. */
export function suggestionSearchText(suggestion: SearchSuggestion): string {
  return suggestion.kind !== 'lab' && suggestion.detail ? `${suggestion.label} ${suggestion.detail}` : suggestion.label;
}

/** The small grey text of a row: the lab's city, or how many labs offer it. */
export function suggestionMeta(suggestion: SearchSuggestion): string {
  return suggestion.kind === 'lab' ? (suggestion.detail ?? '') : plural(suggestion.labCount, 'lab');
}

export interface TextPart {
  text: string;
  match: boolean;
}

/**
 * `label` split into parts, marking where a typed word starts a word of the label (or, failing that,
 * occurs inside it), case-insensitive: "tens" in "Proof load and wedge tensile" marks "tens".
 */
export function highlightParts(label: string, query: string): TextPart[] {
  const words = [...new Set(query.toLowerCase().split(/[\s,;]+/).map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')))]
    .filter((w) => w.length > 0)
    .sort((a, b) => b.length - a.length);
  const lower = label.toLowerCase();
  const marked = new Array<boolean>(label.length).fill(false);
  for (const word of words) {
    let at = -1;
    for (let from = lower.indexOf(word); from >= 0; from = lower.indexOf(word, from + 1)) {
      if (from === 0 || !/[\p{L}\p{N}]/u.test(lower[from - 1]!)) {
        at = from;
        break;
      }
      if (at < 0) at = from;
    }
    if (at >= 0) marked.fill(true, at, at + word.length);
  }
  const parts: TextPart[] = [];
  for (let i = 0; i < label.length; i += 1) {
    const last = parts[parts.length - 1];
    if (last && last.match === marked[i]) last.text += label[i];
    else parts.push({ text: label[i]!, match: marked[i]! });
  }
  return parts;
}
