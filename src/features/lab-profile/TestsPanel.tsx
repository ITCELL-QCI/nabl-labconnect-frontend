'use client';

import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { LabTest, NablProduct } from '@/contract';
import {
  Banner,
  Button,
  Checkbox,
  Chip,
  EmptyState,
  ErrorState,
  Field,
  FieldGrid,
  FormError,
  Input,
  Loading,
  Modal,
  Pager,
  Panel,
  PanelHeader,
  Select,
  Table,
  Td,
  Textarea,
  Th,
  useToast,
} from '@/components/ui';
import { applyApiError, errorMessage } from '@/lib/forms';
import { formatINR, plural } from '@/lib/format';
import { LAB_TEST_FIELDS, labTestDefaults, labTestResolver, labTestUpdateResolver } from './forms';
import { type SaveLabTestInput, TESTS_PAGE_SIZE, useDeleteLabTest, useLabTests, useSaveLabTest, useUnclassifiedTestCount } from './hooks';
import { NablProductPicker, nablProductPath } from './NablProductPicker';

function TestModal({ test, onClose }: { test?: LabTest; onClose: () => void }) {
  const { toast } = useToast();
  const save = useSaveLabTest();
  const [formError, setFormError] = useState<string | null>(null);
  const [product, setProduct] = useState<NablProduct | null>(test?.nablProduct ?? null);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors },
  } = useForm({ resolver: test ? labTestUpdateResolver(test) : labTestResolver, defaultValues: labTestDefaults(test) });
  const accredited = useWatch({ control, name: 'isAccredited' });
  // A new test always needs the declaration; an existing one only when its status changes.
  const needsDeclaration = !test || (accredited !== '' && (accredited === 'true') !== test.isAccredited);

  // The resolver has already turned the inputs into the request body (create or update).
  const submit = handleSubmit((body) => {
    setFormError(null);
    save.mutate(
      (test ? { id: test.id, body } : { body }) as SaveLabTestInput,
      {
        onSuccess: () => {
          toast(test ? 'Test saved' : 'Test added');
          onClose();
        },
        onError: (error) => setFormError(applyApiError(error, setError, LAB_TEST_FIELDS)),
      },
    );
  });

  return (
    <Modal
      open
      wide
      onClose={onClose}
      onSubmit={submit}
      title={test ? 'Edit test' : 'Add a test'}
      footer={
        <>
          <Button onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : test ? 'Save test' : 'Add test'}
          </Button>
        </>
      }
    >
      {test && !test.nablProduct ? (
        <Banner tone="warn" title="Not filed under a NABL product yet.">
          It was added as “{test.product}”. Pick the matching NABL 120 product below.
        </Banner>
      ) : null}
      <FieldGrid>
        <input type="hidden" {...register('nablProductId')} />
        <NablProductPicker
          value={product}
          error={errors.nablProductId?.message}
          onChange={(chosen) => {
            setProduct(chosen);
            setValue('nablProductId', String(chosen.id), { shouldValidate: true });
          }}
        />
        <Field label="Test name" hint="Your name for the test. Buyers see only this name." error={errors.parameter?.message}>
          <Input placeholder="Tensile strength, proof stress and elongation" {...register('parameter')} />
        </Field>
        <Field label="Method" error={errors.method?.message}>
          <Input placeholder="IS 1608 (Part 1)" {...register('method')} />
        </Field>
        <Field
          label="Price per sample (₹)"
          hint="Before GST. Leave empty for “price on request”."
          error={errors.pricePaise?.message}
        >
          <Input inputMode="decimal" placeholder="Price on request" {...register('pricePaise')} />
        </Field>
        <Field label="Turnaround (days)" error={errors.tatDays?.message}>
          <Input inputMode="numeric" placeholder="5" {...register('tatDays')} />
        </Field>
        <Field label="Range" optional error={errors.range?.message}>
          <Input placeholder="Up to 1000 kN" {...register('range')} />
        </Field>
        <Field label="Minimum quantity per sample" optional error={errors.minQty?.message}>
          <Input placeholder="3 pieces × 600 mm" {...register('minQty')} />
        </Field>
        <Field label="Sample conditions" optional className="col-span-full" error={errors.sampleConditions?.message}>
          <Textarea rows={2} placeholder="Straight lengths, free of rust, tagged with heat number" {...register('sampleConditions')} />
        </Field>
        <Field label="Accreditation" error={errors.isAccredited?.message}>
          <Select {...register('isAccredited')}>
            <option value="">Choose…</option>
            <option value="true">Accredited (in our NABL scope)</option>
            <option value="false">Not accredited</option>
          </Select>
        </Field>
        {needsDeclaration ? (
          <div className="col-span-full">
            <Checkbox {...register('accreditationDeclared')}>
              <b className="font-medium">I confirm this accreditation status is correct.</b>
              <br />
              <span className="text-[13px] text-muted">
                Your lab is responsible for it. Declaring a test accredited when it is outside your NABL scope may lead
                to action against the lab.
              </span>
            </Checkbox>
            {errors.accreditationDeclared?.message ? (
              <p className="mt-1 text-[13px] text-bad" role="alert">
                {errors.accreditationDeclared.message}
              </p>
            ) : null}
          </div>
        ) : null}
        <Checkbox className="col-span-full" {...register('isActive')}>
          <b className="font-medium">Show to buyers</b>
          <br />
          <span className="text-[13px] text-muted">Switch off to keep the test in your list without offering it.</span>
        </Checkbox>
      </FieldGrid>
      <FormError>{formError}</FormError>
    </Modal>
  );
}

function RemoveTestModal({ test, onClose }: { test: LabTest; onClose: () => void }) {
  const { toast } = useToast();
  const remove = useDeleteLabTest();
  return (
    <Modal
      open
      onClose={onClose}
      title="Remove this test?"
      footer={
        <>
          <Button onClick={onClose} disabled={remove.isPending}>
            Keep it
          </Button>
          <Button
            variant="danger"
            disabled={remove.isPending}
            onClick={() =>
              remove.mutate(test.id, {
                onSuccess: () => {
                  toast('Test removed');
                  onClose();
                },
              })
            }
          >
            {remove.isPending ? 'Removing…' : 'Remove test'}
          </Button>
        </>
      }
    >
      <p className="text-[14px]">
        <b>{test.parameter}</b> on {test.product} will no longer be offered. Bookings that already include it are not
        affected.
      </p>
      <FormError>{remove.isError ? errorMessage(remove.error) : null}</FormError>
    </Modal>
  );
}

type Dialog = { kind: 'add' } | { kind: 'edit'; test: LabTest } | { kind: 'remove'; test: LabTest } | null;

/** The lab's tests with prices: add, edit and remove. An empty price is shown as "Price on request". */
export function TestsPanel() {
  const [page, setPage] = useState(1);
  const [onlyUnclassified, setOnlyUnclassified] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const tests = useLabTests(page, onlyUnclassified ? false : undefined);
  const unclassified = useUnclassifiedTestCount();
  const unclassifiedCount = unclassified.data ?? 0;

  return (
    <Panel aria-busy={tests.isFetching}>
      <PanelHeader>
        <h2 className="flex-1">Tests and prices</h2>
        {tests.data ? <span className="text-[13px] text-muted">{plural(tests.data.total, 'test')}</span> : null}
        <Button variant="primary" size="sm" onClick={() => setDialog({ kind: 'add' })}>
          Add test
        </Button>
      </PanelHeader>
      {unclassifiedCount > 0 || onlyUnclassified ? (
        <Banner tone="warn" title={`${plural(unclassifiedCount, 'test')} not filed under a NABL product.`}>
          Buyers find tests by their NABL 120 product. Edit each one and pick its product.{' '}
          <Button
            size="sm"
            onClick={() => {
              setOnlyUnclassified(!onlyUnclassified);
              setPage(1);
            }}
          >
            {onlyUnclassified ? 'Show all tests' : 'Show only these'}
          </Button>
        </Banner>
      ) : null}
      {tests.isPending ? (
        <Loading />
      ) : tests.isError ? (
        <ErrorState title="Could not load your tests" onRetry={() => tests.refetch()}>
          {errorMessage(tests.error)}
        </ErrorState>
      ) : tests.data.items.length === 0 ? (
        <EmptyState
          title="No tests yet"
          action={
            <Button variant="primary" onClick={() => setDialog({ kind: 'add' })}>
              Add your first test
            </Button>
          }
        >
          Add the tests you offer. Buyers can book you once at least one test has a price.
        </EmptyState>
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <Th>Test</Th>
                <Th>Method</Th>
                <Th num>Price per sample</Th>
                <Th num>Turnaround</Th>
                <Th>Shown to buyers</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {tests.data.items.map((test) => (
                <tr key={test.id}>
                  <Td className="min-w-[190px]">
                    {test.parameter}
                    {test.isAccredited ? null : (
                      <>
                        {' '}
                        <Chip tone="warn">Non-accredited</Chip>
                      </>
                    )}
                    <div className="text-[13px] text-muted">
                      {test.nablProduct ? (
                        <>
                          {test.nablProduct.name}
                          <span className="block text-[12px]">{nablProductPath(test.nablProduct)}</span>
                        </>
                      ) : (
                        <>
                          {test.product} <Chip tone="warn">Unclassified</Chip>
                        </>
                      )}
                    </div>
                    {test.minQty ? <div className="text-[13px] text-muted">Min. {test.minQty}</div> : null}
                  </Td>
                  <Td className="min-w-[120px] text-[13px]">
                    {test.method}
                    {test.range ? <div className="text-muted">{test.range}</div> : null}
                  </Td>
                  <Td num className="whitespace-nowrap">
                    {test.pricePaise === null ? <Chip>Price on request</Chip> : formatINR(test.pricePaise)}
                  </Td>
                  <Td num className="whitespace-nowrap">
                    {plural(test.tatDays, 'day')}
                  </Td>
                  <Td>{test.isActive ? <Chip tone="good">Yes</Chip> : <Chip>Hidden</Chip>}</Td>
                  <Td num>
                    <span className="inline-flex gap-2">
                      <Button size="sm" aria-label={`Edit ${test.parameter}`} onClick={() => setDialog({ kind: 'edit', test })}>
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        aria-label={`Remove ${test.parameter}`}
                        onClick={() => setDialog({ kind: 'remove', test })}
                      >
                        Remove
                      </Button>
                    </span>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={tests.data.page} pageSize={TESTS_PAGE_SIZE} total={tests.data.total} onPage={setPage} />
        </>
      )}
      {dialog?.kind === 'add' ? <TestModal onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === 'edit' ? <TestModal test={dialog.test} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === 'remove' ? <RemoveTestModal test={dialog.test} onClose={() => setDialog(null)} /> : null}
    </Panel>
  );
}
