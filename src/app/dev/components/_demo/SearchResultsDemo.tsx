'use client';

import { useState } from 'react';
import {
  Button,
  Chip,
  EmptyState,
  Field,
  FilterChip,
  Icon,
  Input,
  PageHeader,
  Panel,
  PanelBody,
  Select,
  useToast,
} from '@/components/ui';
import { formatDate, formatINR, plural } from '@/lib/format';
import { BUYER_SITE, LABS, NOW, distanceKm, type DemoLab } from './seed';

const DAY = 86_400_000;
const SUGGESTIONS = ['IS 1786 tensile', 'Lead paint', 'Salt spray', 'Effluent COD', 'Fasteners proof load', 'Radiography'];
const SORTS = [
  ['best', 'Best match'],
  ['price', 'Lowest price'],
  ['tat', 'Fastest'],
  ['dist', 'Nearest'],
] as const;
type Sort = (typeof SORTS)[number][0];

function CertificateChip({ lab }: { lab: DemoLab }) {
  if (lab.status === 'suspended') return <Chip tone="bad">NABL accreditation suspended</Chip>;
  const daysLeft = Math.floor((Date.parse(`${lab.validTo}T00:00:00+05:30`) - NOW) / DAY);
  if (daysLeft < 0) return <Chip tone="bad">NABL certificate expired</Chip>;
  if (daysLeft < 60) {
    return (
      <Chip tone="warn">
        NABL {lab.certificate}, expires {formatDate(lab.validTo)}
      </Chip>
    );
  }
  return (
    <Chip tone="gold">
      <Icon name="shield" size={14} /> NABL {lab.certificate}
    </Chip>
  );
}

const cities = [...new Set(LABS.map((lab) => lab.city))].sort();
const disciplines = [...new Set(LABS.flatMap((lab) => lab.disciplines))].sort();

/** The "Find a lab" screen with working demo filters, built only from shared components. */
export function SearchResultsDemo() {
  const { toast } = useToast();
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
  const [discipline, setDiscipline] = useState('');
  const [tat, setTat] = useState('');
  const [sort, setSort] = useState<Sort>('best');

  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  const results = LABS.map((lab) => {
    let matches = lab.tests.filter((test) => {
      const hay = `${test.discipline} ${test.product} ${test.parameter} ${test.method} ${lab.name} ${lab.city}`.toLowerCase();
      return tokens.every((token) => hay.includes(token));
    });
    if (discipline) matches = matches.filter((test) => test.discipline === discipline);
    if (tat) matches = matches.filter((test) => test.tatDays <= Number(tat));
    if (city && lab.city !== city) matches = [];
    return {
      lab,
      matches,
      km: distanceKm(lab),
      minPaise: Math.min(...matches.map((test) => test.pricePaise)),
      minTat: Math.min(...matches.map((test) => test.tatDays)),
      bookable: lab.status === 'active',
    };
  })
    .filter((result) => result.matches.length > 0)
    .sort((a, b) => {
      if (a.bookable !== b.bookable) return a.bookable ? -1 : 1;
      if (sort === 'price') return a.minPaise - b.minPaise;
      if (sort === 'tat') return a.minTat - b.minTat;
      if (sort === 'dist') return a.km - b.km;
      return b.matches.length - a.matches.length || a.km - b.km;
    });

  const clear = () => {
    setDraft('');
    setQuery('');
    setCity('');
    setDiscipline('');
    setTat('');
  };

  return (
    <>
      <PageHeader
        title="Find an accredited lab"
        sub={`Search by product, test or standard. Distances are from your ${BUYER_SITE.label}.`}
      />
      <Panel className="mb-[18px]">
        <PanelBody>
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              setQuery(draft);
            }}
          >
            <div className="grid grid-cols-[minmax(0,2.2fr)_repeat(3,minmax(0,1fr))_auto] items-end gap-[10px] max-[980px]:grid-cols-2">
              <Field label="What do you need tested?" className="max-[980px]:col-span-full">
                <Input
                  name="q"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="e.g. TMT tensile, IS 1786, lead in paint"
                />
              </Field>
              <Field label="City">
                <Select name="city" value={city} onChange={(event) => setCity(event.target.value)}>
                  <option value="">Anywhere</option>
                  {cities.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Discipline">
                <Select name="discipline" value={discipline} onChange={(event) => setDiscipline(event.target.value)}>
                  <option value="">All</option>
                  {disciplines.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Turnaround">
                <Select name="tat" value={tat} onChange={(event) => setTat(event.target.value)}>
                  <option value="">Any</option>
                  <option value="2">Up to 2 days</option>
                  <option value="3">Up to 3 days</option>
                  <option value="5">Up to 5 days</option>
                </Select>
              </Field>
              <Button variant="primary" type="submit" className="max-[980px]:col-span-full">
                <Icon name="search" /> Search
              </Button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-[13px] text-muted">Try</span>
              {SUGGESTIONS.map((suggestion) => (
                <FilterChip
                  key={suggestion}
                  onClick={() => {
                    setDraft(suggestion);
                    setQuery(suggestion);
                  }}
                >
                  {suggestion}
                </FilterChip>
              ))}
            </div>
          </form>
        </PanelBody>
      </Panel>

      <div className="mb-[10px] flex flex-wrap items-center justify-between gap-[10px]">
        <p className="text-[13px] text-muted">{plural(results.length, 'lab')} found</p>
        <div className="flex flex-wrap gap-2">
          {SORTS.map(([key, label]) => (
            <FilterChip key={key} on={sort === key} onClick={() => setSort(key)}>
              {label}
            </FilterChip>
          ))}
        </div>
      </div>

      <Panel>
        {results.length ? (
          results.map(({ lab, matches, km, minPaise, bookable }) => (
            <div
              key={lab.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-[18px] gap-y-[6px] border-b border-line p-[18px] last:border-b-0 max-[600px]:grid-cols-[minmax(0,1fr)]"
            >
              <div>
                <h3 className="text-[16px]">{lab.name}</h3>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted">
                  <span>
                    {lab.area}, {lab.city} · {km.toLocaleString('en-IN')} km
                  </span>
                  <span className="font-semibold text-gold">★ {lab.rating.toFixed(1)}</span>
                  <span>({lab.reviews})</span>
                  <CertificateChip lab={lab} />
                </div>
              </div>
              <div className="flex flex-col items-end gap-2 text-right max-[600px]:row-start-3 max-[600px]:items-stretch max-[600px]:text-left">
                <div>
                  <span className="text-[13px] text-muted">from</span>{' '}
                  <span className="font-semibold whitespace-nowrap">{formatINR(minPaise)}</span>
                </div>
                <Button
                  size="sm"
                  variant={bookable ? 'primary' : 'default'}
                  onClick={() => toast(`${lab.name}: the lab page arrives in phase F3.`)}
                >
                  {bookable ? 'View tests and book' : 'View lab'}
                </Button>
              </div>
              <div className="col-span-full mt-[6px] grid gap-1 text-[14px]">
                {matches.slice(0, 3).map((test) => (
                  <div key={test.id} className="flex justify-between gap-3 border-t border-dashed border-line pt-[6px]">
                    <span>
                      {test.parameter}{' '}
                      <span className="text-[13px] text-muted">
                        · {test.product} · {test.method}
                      </span>
                    </span>
                    <span className="text-[13px] whitespace-nowrap">
                      {formatINR(test.pricePaise)} · {test.tatDays} d
                    </span>
                  </div>
                ))}
                {matches.length > 3 ? (
                  <span className="text-[13px] text-muted">+{matches.length - 3} more matching tests</span>
                ) : null}
              </div>
            </div>
          ))
        ) : (
          <EmptyState
            title="No accredited lab matches this search."
            action={
              <Button variant="link" onClick={clear}>
                Clear filters
              </Button>
            }
          >
            Try a broader term or clear the filters.
          </EmptyState>
        )}
      </Panel>
      <p className="mt-7 text-[12px] text-muted">Demo data. Labs and certificate numbers are fictional.</p>
    </>
  );
}
