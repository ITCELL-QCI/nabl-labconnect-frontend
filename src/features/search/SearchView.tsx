'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { CertChip, LabResultCard } from '@/components/lab';
import { Button, ButtonLink, EmptyState, ErrorState, FilterChip, Loading, PageHeader, Pager, Panel, PanelBody } from '@/components/ui';
import { errorMessage } from '@/lib/forms';
import { plural } from '@/lib/format';
import { useSession } from '@/lib/session-context';
import { SearchForm, SearchModeTabs } from './SearchForm';
import { useSearchLabs } from './hooks';
import { labHref } from './lab';
import {
  EMPTY_SEARCH,
  SEARCH_PAGE_SIZE,
  SORT_CHOICES,
  parseSearchState,
  searchHref,
  toSearchQuery,
  withChange,
  type SearchState,
} from './url';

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
      <SearchModeTabs mode="labs" filters={state} />
      <Panel className="mb-[18px]">
        <PanelBody>
          {/* Keyed by the searched text, so the box follows the address (back button, suggestion chips). */}
          <SearchForm
            key={state.q}
            filters={state}
            apply={(change) => go(withChange(state, change))}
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
