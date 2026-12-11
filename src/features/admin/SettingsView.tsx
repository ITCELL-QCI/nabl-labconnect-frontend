'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { Settings } from '@/contract';
import {
  Banner,
  Button,
  ButtonLink,
  ErrorState,
  Field,
  FieldGrid,
  FileUpload,
  FormError,
  Input,
  Loading,
  PageHeader,
  Panel,
  PanelBody,
  PanelFooter,
  PanelHeader,
  useToast,
} from '@/components/ui';
import { useOpenFile } from '@/features/files/hooks';
import { OpenButtons } from '@/features/files/OpenButtons';
import { applyApiError, errorMessage } from '@/lib/forms';
import { useAdminSettings, useSaveSettings } from './hooks';
import {
  RATE_FIELDS,
  RATE_LABEL,
  TIMER_FIELDS,
  TIMER_LABEL,
  changedLabels,
  settingsDefaults,
  settingsResolver,
} from './settings';

const ALL_FIELDS = [...RATE_FIELDS, ...TIMER_FIELDS, 'labApplicationTemplateFileId'] as const;

function SettingsForm({ settings }: { settings: Settings }) {
  const { toast } = useToast();
  const save = useSaveSettings();
  const { open: openFile, isOpening } = useOpenFile();
  const [template, setTemplate] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm({ resolver: settingsResolver, defaultValues: settingsDefaults(settings) });

  const submit = handleSubmit((body) => {
    setFormError(null);
    save.mutate(
      { body, template },
      {
        onSuccess: (saved) => {
          const changed = changedLabels(settings, saved);
          toast(changed.length ? `Saved: ${changed.join(', ')}` : 'Settings saved');
          setTemplate(null);
          reset(settingsDefaults(saved));
        },
        onError: (error) => setFormError(applyApiError(error, setError, ALL_FIELDS)),
      },
    );
  });

  const templateId = settings.labApplicationTemplateFileId;

  return (
    <form onSubmit={submit} noValidate>
      <Panel className="mt-0">
        <PanelHeader>
          <h2>Fees</h2>
        </PanelHeader>
        <PanelBody>
          <p className="mb-[14px] text-[14px] text-muted">
            Percentages, up to two decimals. New rates apply to bookings requested from now on; existing bookings keep the
            rates they were made with.
          </p>
          <FieldGrid>
            {RATE_FIELDS.map((field) => (
              <Field key={field} label={`${RATE_LABEL[field].label} (%)`} hint={RATE_LABEL[field].hint} error={errors[field]?.message}>
                <Input inputMode="decimal" autoComplete="off" {...register(field)} />
              </Field>
            ))}
          </FieldGrid>
        </PanelBody>
      </Panel>
      <Panel>
        <PanelHeader>
          <h2>Timers</h2>
        </PanelHeader>
        <PanelBody>
          <FieldGrid>
            {TIMER_FIELDS.map((field) => (
              <Field key={field} label={TIMER_LABEL[field].label} hint={`In ${TIMER_LABEL[field].unit}.`} error={errors[field]?.message}>
                <Input inputMode="numeric" autoComplete="off" {...register(field)} />
              </Field>
            ))}
          </FieldGrid>
        </PanelBody>
      </Panel>
      <Panel>
        <PanelHeader>
          <h2 className="flex-1">Lab application form</h2>
          {templateId ? (
            <span className="inline-flex gap-2">
              <OpenButtons
                name="current application form"
                onOpen={(mode) => void openFile(templateId, mode)}
                busy={(mode) => isOpening(templateId, mode)}
              />
            </span>
          ) : null}
        </PanelHeader>
        <PanelBody>
          {templateId ? null : (
            <Banner tone="warn">No template yet: labs cannot apply on the Join page until you upload one.</Banner>
          )}
          <Field
            label={templateId ? 'Replace the PDF' : 'Upload the PDF'}
            hint="The form labs download, fill in and upload with their application."
            optional={Boolean(templateId)}
            error={errors.labApplicationTemplateFileId?.message}
          >
            <FileUpload value={template} onChange={setTemplate} disabled={save.isPending} />
          </Field>
        </PanelBody>
        <PanelFooter className="flex flex-wrap items-center justify-end gap-2">
          <FormError className="mt-0 mr-auto">{formError}</FormError>
          <Button
            disabled={save.isPending || (!isDirty && !template)}
            onClick={() => {
              reset(settingsDefaults(settings));
              setTemplate(null);
              setFormError(null);
            }}
          >
            Undo changes
          </Button>
          <Button type="submit" variant="primary" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : 'Save settings'}
          </Button>
        </PanelFooter>
      </Panel>
    </form>
  );
}

/** Admin: Settings. Fee rates as percentages, timers, and the lab application PDF template. */
export function SettingsView() {
  const settings = useAdminSettings();
  return (
    <>
      <PageHeader
        title="Settings"
        sub="Fees, timers and the lab application form. Every change is recorded in the audit log with your name."
        actions={<ButtonLink href="/admin/audit-log">Audit log</ButtonLink>}
      />
      {settings.isPending ? (
        <Panel>
          <Loading />
        </Panel>
      ) : settings.isError ? (
        <Panel>
          <ErrorState title="Could not load the settings" onRetry={() => settings.refetch()}>
            {errorMessage(settings.error)}
          </ErrorState>
        </Panel>
      ) : (
        <SettingsForm settings={settings.data} />
      )}
    </>
  );
}
