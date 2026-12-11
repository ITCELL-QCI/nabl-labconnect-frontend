'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, ButtonLink, Combobox, Field, FilterChip, Icon, Select } from '@/components/ui';
import { plural } from '@/lib/format';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { SEARCH_SUGGEST_MIN_LENGTH, type SearchSuggestion } from '@/contract';
import { useSearchSuggestions } from './hooks';
import { labHref } from './lab';
import {
  SUGGEST_DEBOUNCE_MS,
  SUGGESTION_KIND_LABELS,
  highlightParts,
  suggestionMeta,
  suggestionSearchText,
} from './suggestions';
import { SUGGESTIONS, TAT_CHOICES } from './url';

/** The filter fields shared by the lab search (`/search`) and the test search (`/search/tests`). */
export interface SearchFilters {
  q: string;
  city: string;
  discipline: string;
  /** Longest turnaround in days as text; empty for any. */
  tat: string;
}

/** Dropdown values: the API's list, plus the current value while the list is still loading. */
function choices(all: readonly string[] | undefined, current: string): string[] {
  const list = [...(all ?? [])];
  if (current && !list.includes(current)) list.push(current);
  return list.sort((a, b) => a.localeCompare(b));
}

/** `text` with the typed words in bold. */
function Highlighted({ text, query }: { text: string; query: string }) {
  return highlightParts(text, query).map((part, i) =>
    part.match ? (
      <strong key={i} className="font-semibold">
        {part.text}
      </strong>
    ) : (
      <span key={i}>{part.text}</span>
    ),
  );
}

/** One row of the suggestion list: the label with the typed words in bold, its kind, and labs or city. */
function SuggestionRow({ suggestion, query }: { suggestion: SearchSuggestion; query: string }) {
  return (
    <span className="flex items-baseline justify-between gap-3">
      <span className="min-w-0 font-normal">
        <Highlighted text={suggestion.label} query={query} />
        {suggestion.kind !== 'lab' && suggestion.detail ? (
          <span className="text-muted">
            {' · '}
            <Highlighted text={suggestion.detail} query={query} />
          </span>
        ) : null}
      </span>
      <span className="shrink-0 text-[12px] text-muted">
        {SUGGESTION_KIND_LABELS[suggestion.kind]}
        {suggestionMeta(suggestion) ? ` · ${suggestionMeta(suggestion)}` : ''}
      </span>
    </span>
  );
}

/**
 * "What do you need tested?" with suggestions while typing (tests, products, standards, labs).
 * Choosing a lab opens its page; choosing anything else searches for it at once. Enter without
 * choosing searches for the text as typed.
 */
function SearchBox({ value, onChange, onSearch }: { value: string; onChange: (text: string) => void; onSearch: (q: string) => void }) {
  const router = useRouter();
  const typed = useDebouncedValue(value, SUGGEST_DEBOUNCE_MS);
  const suggestions = useSearchSuggestions(typed);
  const options = value.trim().length >= SEARCH_SUGGEST_MIN_LENGTH ? (suggestions.data?.suggestions ?? []) : [];
  return (
    <Combobox
      name="q"
      type="search"
      maxLength={200}
      placeholder="e.g. TMT tensile, IS 1786, lead in paint"
      listLabel="Suggestions"
      value={value}
      onValueChange={onChange}
      options={options}
      optionKey={(s) => `${s.kind}:${s.labId ?? ''}:${s.label}:${s.detail ?? ''}`}
      renderOption={(s) => <SuggestionRow suggestion={s} query={value} />}
      onOptionSelect={(s) => {
        if (s.kind === 'lab' && s.labId) {
          router.push(labHref(s.labId));
          return;
        }
        const q = suggestionSearchText(s);
        onChange(q);
        onSearch(q);
      }}
    />
  );
}

/**
 * The search form shared by both search pages: the suggestion box plus the City, Discipline and
 * Turnaround filters. `apply` is given only the fields that changed, so each page maps them onto
 * its own address (the lab search and the test search keep different sort options).
 */
export function SearchForm({
  filters,
  apply,
  cities,
  disciplines,
}: {
  filters: SearchFilters;
  apply: (change: Partial<SearchFilters>) => void;
  cities: readonly string[] | undefined;
  disciplines: readonly string[] | undefined;
}) {
  const [draft, setDraft] = useState(filters.q);
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        apply({ q: draft.trim() });
      }}
    >
      <div className="grid grid-cols-[minmax(0,2.2fr)_repeat(3,minmax(0,1fr))_auto] items-end gap-[10px] max-[980px]:grid-cols-2">
        <Field label="What do you need tested?" className="max-[980px]:col-span-full">
          <SearchBox value={draft} onChange={setDraft} onSearch={(q) => apply({ q })} />
        </Field>
        <Field label="City">
          <Select name="city" value={filters.city} onChange={(event) => apply({ q: draft.trim(), city: event.target.value })}>
            <option value="">Anywhere</option>
            {choices(cities, filters.city).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Discipline">
          <Select
            name="discipline"
            value={filters.discipline}
            onChange={(event) => apply({ q: draft.trim(), discipline: event.target.value })}
          >
            <option value="">All</option>
            {choices(disciplines, filters.discipline).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Turnaround">
          <Select name="tat" value={filters.tat} onChange={(event) => apply({ q: draft.trim(), tat: event.target.value })}>
            <option value="">Any</option>
            {[...new Set([...TAT_CHOICES.map(String), ...(filters.tat ? [filters.tat] : [])])]
              .sort((a, b) => Number(a) - Number(b))
              .map((days) => (
                <option key={days} value={days}>
                  Up to {plural(Number(days), 'day')}
                </option>
              ))}
          </Select>
        </Field>
        <Button variant="primary" type="submit" className="h-10 max-[980px]:col-span-full">
          <Icon name="search" /> Search
        </Button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-[13px] text-muted">Try</span>
        {SUGGESTIONS.map((suggestion) => (
          <FilterChip key={suggestion} onClick={() => apply({ q: suggestion })}>
            {suggestion}
          </FilterChip>
        ))}
      </div>
    </form>
  );
}

/** Tabs to switch between the lab search and the test search, carrying the shared filters across. */
export function SearchModeTabs({ mode, filters }: { mode: 'labs' | 'tests'; filters: SearchFilters }) {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.city) params.set('city', filters.city);
  if (filters.discipline) params.set('discipline', filters.discipline);
  if (filters.tat) params.set('tat', filters.tat);
  const suffix = params.toString() ? `?${params}` : '';
  return (
    <div className="mb-[14px] flex gap-2">
      <ButtonLink href={`/search${suffix}`} size="sm" variant={mode === 'labs' ? 'primary' : 'default'} aria-current={mode === 'labs' ? 'page' : undefined}>
        Labs
      </ButtonLink>
      <ButtonLink href={`/search/tests${suffix}`} size="sm" variant={mode === 'tests' ? 'primary' : 'default'} aria-current={mode === 'tests' ? 'page' : undefined}>
        Tests
      </ButtonLink>
    </div>
  );
}
