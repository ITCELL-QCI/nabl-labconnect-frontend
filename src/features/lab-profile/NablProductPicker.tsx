'use client';

import { useState } from 'react';
import type { NablProduct } from '@/contract';
import { Combobox, Field, Select } from '@/components/ui';
import { useNablGroupProducts, useNablGroups, useNablProductSearch } from '@/features/nabl/hooks';

/** "1.8.2 Building, Infrastructure & Construction Materials · Mechanical" */
export function nablProductPath(product: Pick<NablProduct, 'groupCode' | 'groupName' | 'disciplineName'>): string {
  return `${product.groupCode} ${product.groupName} · ${product.disciplineName}`;
}

/**
 * Picks the NABL 120 product a test is filed under: search by name, or browse discipline → product
 * group → product. Shows the choice with its group and NABL's note.
 */
export function NablProductPicker({
  value,
  onChange,
  error,
}: {
  value: NablProduct | null;
  onChange: (product: NablProduct) => void;
  error?: string;
}) {
  const [text, setText] = useState('');
  const [disciplineCode, setDisciplineCode] = useState(value?.disciplineCode ?? '');
  const [groupCode, setGroupCode] = useState(value?.groupCode ?? '');
  const groups = useNablGroups();
  const found = useNablProductSearch(text);
  const groupProducts = useNablGroupProducts(groupCode);
  const discipline = groups.data?.disciplines.find((d) => d.code === disciplineCode);

  const choose = (product: NablProduct) => {
    setText('');
    setDisciplineCode(product.disciplineCode);
    setGroupCode(product.groupCode);
    onChange(product);
  };

  return (
    <div className="col-span-full grid gap-3">
      <Field
        label="NABL product"
        hint="The product the test is run on, from NABL 120. Search by name or browse below."
        error={error}
      >
        <Combobox
          value={text}
          onValueChange={setText}
          options={text.trim().length >= 2 ? (found.data ?? []) : []}
          optionKey={(product) => String(product.id)}
          listLabel="NABL products"
          placeholder="e.g. reinforcement steel, cement, cables"
          onOptionSelect={choose}
          renderOption={(product) => (
            <span>
              {product.name}
              <span className="block text-[12px] text-muted">{nablProductPath(product)}</span>
            </span>
          )}
        />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Discipline">
          <Select
            value={disciplineCode}
            onChange={(event) => {
              setDisciplineCode(event.target.value);
              setGroupCode('');
            }}
            disabled={!groups.data}
          >
            <option value="">Choose…</option>
            {groups.data?.disciplines.map((d) => (
              <option key={d.code} value={d.code}>
                {d.code} {d.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Product group">
          <Select value={groupCode} onChange={(event) => setGroupCode(event.target.value)} disabled={!discipline}>
            <option value="">Choose…</option>
            {discipline?.groups.map((g) => (
              <option key={g.code} value={g.code}>
                {g.code} {g.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Product">
          <Select
            value={value && value.groupCode === groupCode ? String(value.id) : ''}
            onChange={(event) => {
              const product = groupProducts.data?.find((p) => String(p.id) === event.target.value);
              if (product) choose(product);
            }}
            disabled={!groupProducts.data}
          >
            <option value="">Choose…</option>
            {groupProducts.data?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {value ? (
        <div className="rounded-md border border-line bg-surface-2 px-3 py-2 text-[14px]" aria-live="polite">
          <b className="font-medium">{value.name}</b>
          <div className="text-[13px] text-muted">{nablProductPath(value)}</div>
          {value.note ? <div className="mt-1 text-[12px] text-muted">{value.note}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
