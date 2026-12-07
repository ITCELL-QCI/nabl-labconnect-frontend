'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { CertChip, LabResultCard } from '@/components/lab';
import {
  Button,
  ButtonLink,
  Combobox,
  EmptyState,
  ErrorState,
  Field,
  FilterChip,
  Icon,
  Loading,
  PageHeader,
  Pager,
  Panel,
  PanelBody,
  Select,
} from '@/components/ui';
import { errorMessage } from '@/lib/forms';
import { plural } from '@/lib/format';
import { useSession } from '@/lib/session-context';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { SEARCH_SUGGEST_MIN_LENGTH, type SearchSuggestion } from '@/contract';
import { useSearchLabs, useSearchSuggestions } from './hooks';
import { labHref } from './lab';
import {
  SUGGEST_DEBOUNCE_MS,
  SUGGESTION_KIND_LABELS,
  highlightParts,
  suggestionMeta,
  suggestionSearchText,
} from './suggestions';
import {
  EMPTY_SEARCH,
  SEARCH_PAGE_SIZE,
  SORT_CHOICES,
  SUGGESTIONS,
  TAT_CHOICES,
  parseSearchState,
  searchHref,
  toSearchQuery,
  withChange,
  type SearchState,
} from './url';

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

function SearchForm({ state, go, cities, disciplines }: {
  state: SearchState;
  go: (next: SearchState) => void;
  cities: readonly string[] | undefined;
  disciplines: readonly string[] | undefined;
}) {
  const [draft, setDraft] = useState(state.q);
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        go(withChange(state, { q: draft.trim() }));
      }}
    >
      <div className="grid grid-cols-[minmax(0,2.2fr)_repeat(3,minmax(0,1fr))_auto] items-end gap-[10px] max-[980px]:grid-cols-2">
        <Field label="What do you need tested?" className="max-[980px]:col-span-full">
          <SearchBox value={draft} onChange={setDraft} onSearch={(q) => go(withChange(state, { q }))} />
        </Field>
        <Field label="City">
          <Select name="city" value={state.city} onChange={(event) => go(withChange(state, { q: draft.trim(), city: event.target.value }))}>
            <option value="">Anywhere</option>
            {choices(cities, state.city).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Discipline">
          <Select
            name="discipline"
            value={state.discipline}
            onChange={(event) => go(withChange(state, { q: draft.trim(), discipline: event.target.value }))}
          >
            <option value="">All</option>
            {choices(disciplines, state.discipline).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Turnaround">
          <Select name="tat" value={state.tat} onChange={(event) => go(withChange(state, { q: draft.trim(), tat: event.target.value }))}>
            <option value="">Any</option>
            {[...new Set([...TAT_CHOICES.map(String), ...(state.tat ? [state.tat] : [])])]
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
          <FilterChip key={suggestion} onClick={() => go(withChange(state, { q: suggestion }))}>
            {suggestion}
          </FilterChip>
        ))}
      </div>
    </form>
  );
}

/** "Find a lab": the search form, sort chips and result cards. Filters and sort live in the address. */
export function SearchView() {
  const router = useRouter();
  const session = useSession();
  const state = parseSearchState(useSearchParams());
  const results = useSearchLabs(toSearchQuery(state));
  const go = (next: SearchState) => router.push(searchHref(next), { scroll: false });

  return (
    <>
      <PageHeader
        title="Find an accredited lab"
        sub={`Search by product, test or standard.${session?.siteLabel ? ` Distances are from your ${session.siteLabel}.` : ''}`}
      />
      <Panel className="mb-[18px]">
        <PanelBody>
          {/* Keyed by the searched text, so the box follows the address (back button, suggestion chips). */}
          <SearchForm
            key={state.q}
            state={state}
            go={go}
            cities={results.data?.facets.cities}
            disciplines={results.data?.facets.disciplines}
          />
        </PanelBody>
      </Panel>

      <div className="mb-[10px] flex flex-wrap items-center justify-between gap-[10px]">
        <p className="text-[13px] text-muted" aria-live="polite">
          {results.data ? `${plural(results.data.total, 'lab')} found` : results.isError ? '' : 'Searching…'}
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Sort by">
          {SORT_CHOICES.map(([key, label]) => (
            <FilterChip key={key} on={state.sort === key} onClick={() => go(withChange(state, { sort: key }))}>
              {label}
            </FilterChip>
          ))}
        </div>
      </div>

      <Panel aria-busy={results.isFetching}>
        {results.isPending ? (
          <Loading>Searching…</Loading>
        ) : results.isError ? (
          <ErrorState title="Could not search" onRetry={() => results.refetch()}>
            {errorMessage(results.error)}
          </ErrorState>
        ) : results.data.items.length === 0 ? (
          <EmptyState
            title="No accredited lab matches this search."
            action={
              <Button variant="link" onClick={() => go({ ...EMPTY_SEARCH, sort: state.sort })}>
                Clear filters
              </Button>
            }
          >
            Try a broader term or clear the filters.
          </EmptyState>
        ) : (
          <>
            {results.data.items.map((lab) => (
              <LabResultCard
                key={lab.id}
                name={lab.name}
                place={lab.city}
                distanceKm={lab.distanceKm}
                rating={lab.ratingAvg === null ? null : { average: lab.ratingAvg, count: lab.ratingCount }}
                cert={<CertChip lab={lab} />}
                fromPricePaise={lab.minPricePaise}
                tests={lab.matchingTests}
                matchingTestCount={lab.matchingTestCount}
                action={
                  <ButtonLink href={labHref(lab.id)} size="sm" variant={lab.bookable ? 'primary' : 'default'}>
                    {lab.bookable ? 'View tests and book' : 'View lab'}
                  </ButtonLink>
                }
              />
            ))}
            <Pager
              page={results.data.page}
              pageSize={SEARCH_PAGE_SIZE}
              total={results.data.total}
              onPage={(page) => router.push(searchHref({ ...state, page }))}
            />
          </>
        )}
      </Panel>
    </>
  );
}
