'use client';

import { useState } from 'react';
import { SAMPLE_FIELD_KEYS, type LabProfile, type SampleFieldKey, type SampleFieldRules } from '@/contract';
import { Button, Field, FieldGrid, FormError, Panel, PanelBody, PanelHeader, SegmentedControl, useToast } from '@/components/ui';
import { errorMessage } from '@/lib/forms';
import { useSetSampleFieldRules } from './hooks';

const FIELD_LABEL: Record<SampleFieldKey, string> = { grade: 'Grade', quantity: 'Quantity' };

const RULE_OPTIONS = [
  { value: 'required', label: 'Required' },
  { value: 'optional', label: 'Optional' },
] as const;

/** Which sample fields buyers must fill in when they book the lab. */
export function SampleFieldsPanel({ profile }: { profile: LabProfile }) {
  const { toast } = useToast();
  const save = useSetSampleFieldRules();
  const [rules, setRules] = useState<SampleFieldRules>(profile.sampleFieldRules);
  const [formError, setFormError] = useState<string | null>(null);
  const changed = SAMPLE_FIELD_KEYS.some((key) => rules[key] !== profile.sampleFieldRules[key]);

  const submit = () => {
    setFormError(null);
    save.mutate(rules, {
      onSuccess: (saved) => {
        setRules(saved.sampleFieldRules);
        toast('Sample fields saved');
      },
      onError: (error) => setFormError(errorMessage(error)),
    });
  };

  return (
    <Panel>
      <PanelHeader>
        <h2 className="flex-1">Sample fields</h2>
      </PanelHeader>
      <PanelBody className="grid gap-[14px]">
        <p className="text-[14px] text-muted">
          A sample’s name is always required. Buyers fill these in for each sample when they book.
        </p>
        <FieldGrid>
          {SAMPLE_FIELD_KEYS.map((key) => (
            <Field key={key} label={FIELD_LABEL[key]}>
              <SegmentedControl
                options={RULE_OPTIONS}
                value={rules[key]}
                onChange={(value) => setRules((current) => ({ ...current, [key]: value }))}
              />
            </Field>
          ))}
        </FieldGrid>
        <div>
          <Button variant="primary" disabled={!changed || save.isPending} onClick={submit}>
            {save.isPending ? 'Saving…' : 'Save'}
          </Button>
        </div>
        <FormError className="mt-0">{formError}</FormError>
      </PanelBody>
    </Panel>
  );
}
