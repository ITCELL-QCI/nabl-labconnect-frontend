'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { CertChip } from '@/components/lab';
import {
  Button,
  ButtonLink,
  EmptyState,
  ErrorState,
  FilterChip,
  Loading,
  PageHeader,
  Pager,
  Panel,
  PanelBody,
  Table,
  Td,
  Th,
} from '@/components/ui';
import { errorMessage } from '@/lib/forms';
import { formatINR, plural } from '@/lib/format';
import { SearchForm, SearchModeTabs } from './SearchForm';
import { useSearchTests } from './hooks';
import { labHref } from './lab';
import {
  EMPTY_TEST_SEARCH,
  TEST_SEARCH_PAGE_SIZE,
  TEST_SORT_CHOICES,
  parseTestSearchState,
  testSearchHref,
  toTestSearchQuery,
  withTestChange,
  type TestSearchState,
} from './testUrl';

/**
 * "Find a test": a search focused on tests, not labs. Each row is one lab's offering of a test, so
 * buyers can compare price and turnaround across labs. Filters and sort live in the address.
 */
export function TestSearchView() {
  const router = useRouter();
  const state = parseTestSearchState(useSearchParams());
  const results = useSearchTests(toTestSearchQuery(state));
  const go = (next: TestSearchState) => router.push(testSearchHref(next), { scroll: false });

  return (
    <>
      <PageHeader title="Find a test" sub="Search tests across accredited labs and compare price and turnaround." />
      <SearchModeTabs mode="tests" filters={state} />
      <Panel className="mb-[18px]">
        <PanelBody>
          <SearchForm
            key={state.q}
            filters={state}
            apply={(change) => go(withTestChange(state, change))}
            cities={results.data?.facets.cities}
            disciplines={results.data?.facets.disciplines}
          />
        </PanelBody>
      </Panel>

      <div className="mb-[10px] flex flex-wrap items-center justify-between gap-[10px]">
        <p className="text-[13px] text-muted" aria-live="polite">
          {results.data ? `${plural(results.data.total, 'test')} found` : results.isError ? '' : 'Searching…'}
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Sort by">
          {TEST_SORT_CHOICES.map(([key, label]) => (
            <FilterChip key={key} on={state.sort === key} onClick={() => go(withTestChange(state, { sort: key }))}>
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
            title="No test matches this search."
            action={
              <Button variant="link" onClick={() => go({ ...EMPTY_TEST_SEARCH, sort: state.sort })}>
                Clear filters
              </Button>
            }
          >
            Try a broader term or clear the filters.
          </EmptyState>
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Test</Th>
                  <Th>Lab</Th>
                  <Th num>Price per sample</Th>
                  <Th num>Turnaround</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {results.data.items.map(({ test, lab }) => (
                  <tr key={`${lab.id}:${test.id}`}>
                    <Td className="min-w-[200px]">
                      <b className="font-medium">{test.parameter}</b>
                      <div className="text-[13px] text-muted">
                        {test.product} · {test.method}
                        {test.discipline ? ` · ${test.discipline}` : ''}
                      </div>
                    </Td>
                    <Td className="min-w-[180px]">
                      <div>{lab.name}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted">
                        <span>
                          {lab.city}
                          {lab.distanceKm === null ? '' : ` · ${lab.distanceKm.toLocaleString('en-IN')} km`}
                        </span>
                        <CertChip lab={lab} />
                      </div>
                    </Td>
                    <Td num className="whitespace-nowrap">
                      {test.pricePaise === null ? <span className="text-muted">On request</span> : formatINR(test.pricePaise)}
                    </Td>
                    <Td num className="whitespace-nowrap">
                      {plural(test.tatDays, 'day')}
                    </Td>
                    <Td num>
                      <ButtonLink href={labHref(lab.id, [test.id])} size="sm" variant={lab.bookable ? 'primary' : 'default'}>
                        {lab.bookable ? 'Book' : 'View'}
                      </ButtonLink>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pager
              page={results.data.page}
              pageSize={TEST_SEARCH_PAGE_SIZE}
              total={results.data.total}
              onPage={(page) => router.push(testSearchHref({ ...state, page }))}
            />
          </>
        )}
      </Panel>
    </>
  );
}
