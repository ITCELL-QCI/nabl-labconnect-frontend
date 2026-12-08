'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Controller,
  get,
  useFieldArray,
  useForm,
  useFormState,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetValue,
} from 'react-hook-form';
import {
  FORM_FIELD_TYPES,
  isChoiceField,
  type Draft,
  type FileRef,
  type LabProfile,
  type RequestFormAnswers,
  type RequestFormMode,
  type SetRequestFormSettingsBody,
} from '@/contract';
import {
  AccordionItem,
  Banner,
  Button,
  Checkbox,
  Chip,
  Field,
  FieldGrid,
  FileUpload,
  FormError,
  Input,
  Loading,
  Panel,
  PanelBody,
  PanelHeader,
  SegmentedControl,
  Select,
  Textarea,
  useToast,
} from '@/components/ui';
import { DraftStatus, RestoredDraftBanner } from '@/features/drafts/DraftNotices';
import { useAutoSave, useDiscardDraft, useDraft, useForgetDraft } from '@/features/drafts/hooks';
import { FileRow } from '@/features/files/FileRow';
import { RequestFormFields } from '@/features/request-form/RequestFormFields';
import { blankAnswers } from '@/features/request-form/answers';
import { errorMessage } from '@/lib/forms';
import { plural } from '@/lib/format';
import { useSetRequestFormSettings } from './hooks';
import {
  defaultQuestions,
  FIELD_TYPE_LABEL,
  materialSettingsDefaults,
  newQuestion,
  REQUEST_FORM_MODE_CHOICE,
  requestFormSettingsDefaults,
  requestFormSettingsResolver,
  restoreSettingsDraft,
  toFormField,
  toSettingsDraftData,
  type RequestFormSettingsValues,
} from './request-form';

/**
 * The lab's test request forms: what buyers fill in with a booking, one per material. Every material
 * starts on the default form (the PDF, with the default questions ready for the online form); the
 * lab edits each one: the PDF, an online form built here like a Google Form, or both and the buyer
 * picks one. One accordion item per material keeps the page short.
 */
export function RequestFormPanel({ profile }: { profile: LabProfile }) {
  // The lab's unsaved changes from an earlier visit come back first.
  const draft = useDraft('request_form_settings', profile.id);
  if (draft.isPending) {
    return (
      <Panel>
        <PanelHeader>
          <h2 className="flex-1">Test request form</h2>
        </PanelHeader>
        <Loading />
      </Panel>
    );
  }
  return <RequestFormEditor profile={profile} draft={draft.data ?? null} />;
}

function RequestFormEditor({ profile, draft }: { profile: LabProfile; draft: Draft | null }) {
  const { toast } = useToast();
  const save = useSetRequestFormSettings();
  // Read once: later saves of the draft must not refill the form.
  const [restored, setRestored] = useState(() => {
    const values = draft ? restoreSettingsDraft(profile, draft.data) : null;
    return values && draft ? { values, savedAt: draft.updatedAt } : null;
  });
  const resolver = useMemo(() => requestFormSettingsResolver(), []);
  const form = useForm<RequestFormSettingsValues, unknown, SetRequestFormSettingsBody>({
    resolver,
    defaultValues: requestFormSettingsDefaults(profile),
  });
  const { control, handleSubmit, reset, getValues, setValue, formState } = form;
  const materials = useWatch({ control, name: 'materials' });
  // One material's form open at a time, by key; the first until the lab picks one.
  const [picked, setOpen] = useState<string | null>();
  const open = picked === undefined ? (materials[0]?.key ?? null) : picked;
  const toggle = (key: string) => setOpen(open === key ? null : key);

  // Auto-save the builder as a draft; buyers keep seeing the saved forms until Save.
  const allValues = useWatch({ control }) as RequestFormSettingsValues;
  const autoSave = useAutoSave({
    kind: 'request_form_settings',
    scopeId: profile.id,
    data: toSettingsDraftData(allValues),
    enabled: !save.isPending,
  });
  const { rebase } = autoSave;
  const forgetDraft = useForgetDraft('request_form_settings', profile.id);
  const discard = useDiscardDraft('request_form_settings', profile.id);

  // Fill the form from the draft once, against the saved settings, so Save stays enabled for it.
  const [initialDraft] = useState(restored);
  useEffect(() => {
    if (!initialDraft) return;
    reset(initialDraft.values, { keepDefaultValues: true });
    rebase(toSettingsDraftData(initialDraft.values));
  }, [initialDraft, reset, rebase]);

  // A test on a new material adds that material here, without touching unsaved changes.
  useEffect(() => {
    const have = new Set(getValues('materials').map((material) => material.key));
    const added = profile.materials.filter((material) => !have.has(material.key));
    if (added.length > 0) setValue('materials', [...getValues('materials'), ...added.map(materialSettingsDefaults)]);
  }, [profile, getValues, setValue]);

  /** The form shows `next` as saved: no draft, nothing to send. */
  const settle = (next: LabProfile) => {
    const values = requestFormSettingsDefaults(next);
    reset(values);
    rebase(toSettingsDraftData(values));
    setRestored(null);
  };

  const submit = handleSubmit(
    (body) => {
      // New PDFs, uploaded as the settings are saved; a material that takes no PDF needs none.
      const pdfs = Object.fromEntries(
        getValues('materials').flatMap((material) =>
          material.pdfFile && material.mode !== 'form' ? [[material.name, material.pdfFile]] : [],
        ),
      );
      save.mutate(
        { body, pdfs },
        {
          onSuccess: (next) => {
            forgetDraft();
            settle(next);
            toast('Request forms saved');
          },
        },
      );
    },
    (invalid) => {
      // Open the material with the first problem, so the lab sees it.
      const forms = (invalid.materials ?? []) as unknown as readonly unknown[];
      const first = Array.from(forms).findIndex(Boolean);
      if (first >= 0) setOpen(getValues(`materials.${first}.key`));
    },
  );

  const discardDraft = () => discard.mutate(undefined, { onSuccess: () => settle(profile) });

  const busy = save.isPending;
  return (
    <Panel>
      <PanelHeader>
        <h2 className="flex-1">Test request form</h2>
      </PanelHeader>
      <PanelBody className="grid gap-[18px]">
        {restored ? (
          <RestoredDraftBanner savedAt={restored.savedAt} onDiscard={discardDraft} discarding={discard.isPending}>
            Buyers still see the saved forms until you save.
          </RestoredDraftBanner>
        ) : null}
        {materials.length === 0 ? (
          <p className="text-[14px] text-muted">
            Buyers fill in a request form for each material they send. Add your tests first: each material you test
            gets its own form here, ready to edit.
          </p>
        ) : (
          <form onSubmit={submit} noValidate className="grid gap-[12px]">
            <p className="text-[14px] text-muted">
              Buyers fill in a request form for each material they send. Each material starts with the default form;
              change its questions or upload its PDF as it needs.
            </p>
            {materials.map((material, index) => {
              const saved = profile.materials.find((m) => m.key === material.key);
              return (
                <AccordionItem
                  key={material.key}
                  title={material.name}
                  sub={saved && saved.testCount > 0 ? plural(saved.testCount, 'test') : 'No active tests'}
                  aside={<Chip tone={material.mode === 'pdf' ? undefined : 'info'}>{MODE_LABEL[material.mode]}</Chip>}
                  open={open === material.key}
                  onToggle={() => toggle(material.key)}
                >
                  <MaterialEditor
                    index={index}
                    control={control}
                    register={form.register}
                    setValue={setValue}
                    disabled={busy}
                    errors={formState.errors}
                    savedPdf={saved?.form.requestForm ?? null}
                  />
                </AccordionItem>
              );
            })}
            <FormError className="mt-0">
              {formState.errors.root?.message ?? (save.isError ? errorMessage(save.error) : null)}
            </FormError>
            <div className="mt-[6px]">
              <Button variant="primary" type="submit" disabled={busy || !formState.isDirty}>
                {busy ? 'Saving…' : 'Save form settings'}
              </Button>
            </div>
            <div className="grid gap-1">
              <p className="text-[13px] text-muted">Changes are kept as a draft until you save. Buyers see the saved forms.</p>
              <DraftStatus status={autoSave.status} savedAt={autoSave.savedAt} />
            </div>
          </form>
        )}
      </PanelBody>
    </Panel>
  );
}

const MODE_LABEL: Record<RequestFormMode, string> = Object.fromEntries(
  REQUEST_FORM_MODE_CHOICE.map((choice) => [choice.value, choice.label]),
) as Record<RequestFormMode, string>;

type Settings = Control<RequestFormSettingsValues, unknown, SetRequestFormSettingsBody>;
/** Where a material's questions live in the form. */
type QuestionsPath = `materials.${number}.questions`;

/** A material's form: its mode, questions and PDF. */
function MaterialEditor({
  index,
  control,
  register,
  setValue,
  disabled,
  errors,
  savedPdf,
}: {
  index: number;
  control: Settings;
  register: UseFormRegister<RequestFormSettingsValues>;
  setValue: UseFormSetValue<RequestFormSettingsValues>;
  disabled: boolean;
  errors: FieldErrors<RequestFormSettingsValues>;
  savedPdf: FileRef | null;
}) {
  const [mode, pdfId, keepDefault] = useWatch({
    control,
    name: [`materials.${index}.mode`, `materials.${index}.pdfId`, `materials.${index}.keepDefault`],
  });
  const pdfFile = useWatch({ control, name: `materials.${index}.pdfFile` });
  const rootError = (get(errors, `materials.${index}.root`) as { message?: string } | undefined)?.message;
  const currentPdf = savedPdf && pdfId === savedPdf.id ? savedPdf : null;
  const dirty = { shouldDirty: true };
  return (
    <div className="grid gap-[18px]">
      <Field label="Buyers fill in" hint="With both, each buyer chooses the PDF or the online form.">
        <Controller
          control={control}
          name={`materials.${index}.mode`}
          render={({ field }) => <SegmentedControl options={REQUEST_FORM_MODE_CHOICE} value={field.value} onChange={field.onChange} />}
        />
      </Field>
      {mode !== 'form' && !currentPdf && !pdfFile ? (
        <Banner tone="warn" flush>
          Upload the PDF for this material below, or buyers will not be offered one.
        </Banner>
      ) : null}
      {mode !== 'pdf' ? (
        <QuestionsEditor
          base={`materials.${index}.questions`}
          control={control}
          register={register}
          disabled={disabled}
          isDefault={keepDefault}
          onEdit={() => setValue(`materials.${index}.keepDefault`, false, dirty)}
          onRestoreDefault={
            keepDefault
              ? undefined
              : () => {
                  setValue(`materials.${index}.questions`, defaultQuestions(), dirty);
                  setValue(`materials.${index}.keepDefault`, true, dirty);
                }
          }
        />
      ) : null}
      {mode !== 'form' ? (
        <section className="grid gap-3">
          <h4 className="text-[15px] font-semibold">PDF form</h4>
          <p className="text-[14px] text-muted">
            Your request form for this material as a PDF. Buyers download it while booking, fill it in and upload it.
          </p>
          {currentPdf ? (
            <FileRow
              file={currentPdf}
              label="Current form"
              actions={
                <Button size="sm" variant="danger" disabled={disabled} onClick={() => setValue(`materials.${index}.pdfId`, null, dirty)}>
                  Remove
                </Button>
              }
            />
          ) : null}
          <Field
            label={currentPdf ? 'Replace with' : 'PDF for this material'}
            optional
            hint={pdfFile ? 'Uploaded when you save the form settings.' : undefined}
          >
            <Controller
              control={control}
              name={`materials.${index}.pdfFile`}
              render={({ field }) => <FileUpload value={field.value} onChange={field.onChange} disabled={disabled} />}
            />
          </Field>
        </section>
      ) : null}
      <FormError className="mt-0">{rootError ?? null}</FormError>
    </div>
  );
}

function QuestionsEditor({
  base,
  control,
  register,
  disabled,
  isDefault = false,
  onEdit = () => {},
  onRestoreDefault,
}: {
  base: QuestionsPath;
  control: Settings;
  register: UseFormRegister<RequestFormSettingsValues>;
  disabled: boolean;
  isDefault?: boolean;
  onEdit?: () => void;
  onRestoreDefault?: () => void;
}) {
  const { fields, append, remove, move } = useFieldArray({ control, name: base });
  const questions = useWatch({ control, name: base });
  const [preview, setPreview] = useState(false);
  const [answers, setAnswers] = useState<RequestFormAnswers>({});
  const edited = (fn: () => void) => () => {
    onEdit();
    fn();
  };

  return (
    <section className="grid gap-[12px]">
      <div className="flex flex-wrap items-center gap-[10px]">
        <h4 className="flex-1 text-[15px] font-semibold">Online form</h4>
        {isDefault ? <Chip tone="info">Default questions</Chip> : null}
        {onRestoreDefault ? (
          <Button size="sm" variant="link" disabled={disabled} onClick={onRestoreDefault}>
            Reset to the default questions
          </Button>
        ) : null}
        <Button
          size="sm"
          onClick={() => {
            setAnswers(blankAnswers(questions.map(toFormField)));
            setPreview(!preview);
          }}
        >
          {preview ? 'Edit questions' : 'Preview'}
        </Button>
      </div>
      {preview ? (
        <div className="rounded-lg border border-line p-[16px]">
          <RequestFormFields fields={questions.map(toFormField)} value={answers} onChange={setAnswers} />
        </div>
      ) : (
        <>
          <ol className="grid gap-[12px]">
            {fields.map((row, index) => (
              <li key={row.id} className="rounded-lg border border-line p-[14px]" onChangeCapture={onEdit}>
                <QuestionCard
                  base={base}
                  index={index}
                  count={fields.length}
                  control={control}
                  register={register}
                  disabled={disabled}
                  onMove={(to) => edited(() => move(index, to))()}
                  onRemove={edited(() => remove(index))}
                />
              </li>
            ))}
          </ol>
          <div>
            <Button disabled={disabled} onClick={edited(() => append(newQuestion(questions)))}>
              Add question
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

function QuestionCard({
  base,
  index,
  count,
  control,
  register,
  disabled,
  onMove,
  onRemove,
}: {
  base: QuestionsPath;
  index: number;
  count: number;
  control: Settings;
  register: UseFormRegister<RequestFormSettingsValues>;
  disabled: boolean;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const path = `${base}.${index}` as const;
  const type = useWatch({ control, name: `${path}.type` });
  const { errors: all } = useFormState({ control, name: path });
  const errors = (get(all, path) ?? {}) as Partial<Record<'label' | 'optionsText' | 'help', { message?: string }>>;
  return (
    <FieldGrid>
      <Field label={`Question ${index + 1}`} error={errors.label?.message}>
        <Input placeholder="e.g. Purchase order number" disabled={disabled} {...register(`${path}.label`)} />
      </Field>
      <Field label="Answer type">
        <Select disabled={disabled} {...register(`${path}.type`)}>
          {FORM_FIELD_TYPES.map((t) => (
            <option key={t} value={t}>
              {FIELD_TYPE_LABEL[t]}
            </option>
          ))}
        </Select>
      </Field>
      {isChoiceField(type) ? (
        <Field label="Options" hint="One per line." error={errors.optionsText?.message} className="col-span-full">
          <Textarea rows={4} disabled={disabled} {...register(`${path}.optionsText`)} />
        </Field>
      ) : null}
      <Field label="Help text" optional error={errors.help?.message} className="col-span-full">
        <Input placeholder="Shown under the question" disabled={disabled} {...register(`${path}.help`)} />
      </Field>
      <div className="col-span-full flex flex-wrap items-center gap-[8px]">
        <Checkbox className="flex-1" disabled={disabled} {...register(`${path}.required`)}>
          Required
        </Checkbox>
        <Button size="sm" disabled={disabled || index === 0} onClick={() => onMove(index - 1)}>
          Move up
        </Button>
        <Button size="sm" disabled={disabled || index === count - 1} onClick={() => onMove(index + 1)}>
          Move down
        </Button>
        <Button size="sm" variant="danger" disabled={disabled} onClick={onRemove}>
          Remove
        </Button>
      </div>
    </FieldGrid>
  );
}
