'use client';

import { useMemo, useState } from 'react';
import {
  Controller,
  useFieldArray,
  useForm,
  useFormState,
  useWatch,
  type Control,
  type UseFormRegister,
} from 'react-hook-form';
import {
  FORM_FIELD_TYPES,
  isChoiceField,
  type LabProfile,
  type RequestFormAnswers,
  type SetRequestFormSettingsBody,
} from '@/contract';
import {
  Banner,
  Button,
  Checkbox,
  Chip,
  Field,
  FieldGrid,
  FileUpload,
  FormError,
  Input,
  Panel,
  PanelBody,
  PanelHeader,
  SegmentedControl,
  Select,
  Textarea,
  useToast,
} from '@/components/ui';
import { FileRow } from '@/features/files/FileRow';
import { RequestFormFields } from '@/features/request-form/RequestFormFields';
import { blankAnswers } from '@/features/request-form/answers';
import { errorMessage } from '@/lib/forms';
import { useSetRequestForm, useSetRequestFormSettings } from './hooks';
import {
  FIELD_TYPE_LABEL,
  newQuestion,
  REQUEST_FORM_MODE_CHOICE,
  requestFormSettingsDefaults,
  requestFormSettingsResolver,
  toFormField,
  type RequestFormSettingsValues,
} from './request-form';

/**
 * The lab's test request form: what buyers fill in with a booking. The lab offers its PDF (the
 * default), an online form built here like a Google Form, or both and the buyer picks one.
 */
export function RequestFormPanel({ profile }: { profile: LabProfile }) {
  const { toast } = useToast();
  const save = useSetRequestFormSettings();
  // Saved again unchanged, the default questions stay the default (and follow future updates to it).
  const [keepDefault, setKeepDefault] = useState(profile.requestFormIsDefault);
  const resolver = useMemo(() => requestFormSettingsResolver(() => keepDefault), [keepDefault]);
  const form = useForm<RequestFormSettingsValues, unknown, SetRequestFormSettingsBody>({
    resolver,
    defaultValues: requestFormSettingsDefaults(profile),
  });
  const { control, handleSubmit, reset, formState } = form;
  const mode = useWatch({ control, name: 'mode' });

  const submit = handleSubmit((body) =>
    save.mutate(body, {
      onSuccess: (next) => {
        reset(requestFormSettingsDefaults(next));
        setKeepDefault(next.requestFormIsDefault);
        toast('Request form settings saved');
      },
    }),
  );

  const restoreDefault = () =>
    save.mutate(
      { mode: form.getValues('mode'), fields: null },
      {
        onSuccess: (next) => {
          reset(requestFormSettingsDefaults(next));
          setKeepDefault(true);
          toast('Back to the standard form');
        },
      },
    );

  const busy = save.isPending;
  return (
    <Panel>
      <PanelHeader>
        <h2 className="flex-1">Test request form</h2>
      </PanelHeader>
      <PanelBody className="grid gap-[18px]">
        <form onSubmit={submit} noValidate className="grid gap-[18px]">
          <Field label="Buyers fill in" hint="With both, each buyer chooses the PDF or the online form.">
            <Controller
              control={control}
              name="mode"
              render={({ field }) => (
                <SegmentedControl options={REQUEST_FORM_MODE_CHOICE} value={field.value} onChange={field.onChange} />
              )}
            />
          </Field>
          {mode !== 'form' && !profile.requestForm ? (
            <Banner tone="warn" flush>
              Upload your PDF below, or buyers will not be offered one.
            </Banner>
          ) : null}
          {mode !== 'pdf' ? (
            <QuestionsEditor
              control={control}
              register={form.register}
              disabled={busy}
              isDefault={keepDefault}
              onEdit={() => setKeepDefault(false)}
              onRestoreDefault={profile.requestFormIsDefault ? undefined : restoreDefault}
            />
          ) : null}
          <FormError className="mt-0">
            {formState.errors.root?.message ?? (save.isError ? errorMessage(save.error) : null)}
          </FormError>
          <div>
            <Button variant="primary" type="submit" disabled={busy || !formState.isDirty}>
              {busy ? 'Saving…' : 'Save form settings'}
            </Button>
          </div>
        </form>
        {mode !== 'form' ? <PdfTemplate profile={profile} /> : null}
      </PanelBody>
    </Panel>
  );
}

function QuestionsEditor({
  control,
  register,
  disabled,
  isDefault,
  onEdit,
  onRestoreDefault,
}: {
  control: Control<RequestFormSettingsValues, unknown, SetRequestFormSettingsBody>;
  register: UseFormRegister<RequestFormSettingsValues>;
  disabled: boolean;
  isDefault: boolean;
  onEdit: () => void;
  onRestoreDefault?: () => void;
}) {
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: 'questions',
  });
  const questions = useWatch({ control, name: 'questions' });
  const [preview, setPreview] = useState(false);
  const [answers, setAnswers] = useState<RequestFormAnswers>({});
  const edited = (fn: () => void) => () => {
    onEdit();
    fn();
  };

  return (
    <section className="grid gap-[12px]">
      <div className="flex flex-wrap items-center gap-[10px]">
        <h3 className="flex-1 text-[15px] font-semibold">Online form</h3>
        {isDefault ? <Chip tone="info">Standard form</Chip> : null}
        {onRestoreDefault ? (
          <Button size="sm" variant="link" disabled={disabled} onClick={onRestoreDefault}>
            Reset to the standard form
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
  index,
  count,
  control,
  register,
  disabled,
  onMove,
  onRemove,
}: {
  index: number;
  count: number;
  control: Control<RequestFormSettingsValues, unknown, SetRequestFormSettingsBody>;
  register: UseFormRegister<RequestFormSettingsValues>;
  disabled: boolean;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const type = useWatch({ control, name: `questions.${index}.type` });
  const { errors: all } = useFormState({ control, name: `questions.${index}` });
  const errors = all.questions?.[index] ?? {};
  return (
    <FieldGrid>
      <Field label={`Question ${index + 1}`} error={errors.label?.message}>
        <Input placeholder="e.g. Purchase order number" disabled={disabled} {...register(`questions.${index}.label`)} />
      </Field>
      <Field label="Answer type">
        <Select disabled={disabled} {...register(`questions.${index}.type`)}>
          {FORM_FIELD_TYPES.map((t) => (
            <option key={t} value={t}>
              {FIELD_TYPE_LABEL[t]}
            </option>
          ))}
        </Select>
      </Field>
      {isChoiceField(type) ? (
        <Field label="Options" hint="One per line." error={errors.optionsText?.message} className="col-span-full">
          <Textarea rows={4} disabled={disabled} {...register(`questions.${index}.optionsText`)} />
        </Field>
      ) : null}
      <Field label="Help text" optional error={errors.help?.message} className="col-span-full">
        <Input placeholder="Shown under the question" disabled={disabled} {...register(`questions.${index}.help`)} />
      </Field>
      <div className="col-span-full flex flex-wrap items-center gap-[8px]">
        <Checkbox className="flex-1" disabled={disabled} {...register(`questions.${index}.required`)}>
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

/** The lab's own test request PDF: buyers download it, fill it in and upload it with a booking. */
function PdfTemplate({ profile }: { profile: LabProfile }) {
  const { toast } = useToast();
  const setRequestForm = useSetRequestForm();
  const [file, setFile] = useState<File | null>(null);
  const current = profile.requestForm;
  const busy = setRequestForm.isPending;

  const save = (next: File | null) =>
    setRequestForm.mutate(next, {
      onSuccess: () => {
        setFile(null);
        toast(next ? 'Request form saved' : 'Request form removed');
      },
    });

  return (
    <section className="grid gap-3">
      <h3 className="text-[15px] font-semibold">PDF form</h3>
      <p className="text-[14px] text-muted">
        Your own request form as a PDF. Buyers download it from your lab page, fill it in and upload it with the
        booking. One form per lab.
      </p>
      {current ? (
        <FileRow
          file={current}
          label="Current form"
          actions={
            <Button size="sm" variant="danger" disabled={busy} onClick={() => save(null)}>
              Remove
            </Button>
          }
        />
      ) : null}
      <FileUpload value={file} onChange={setFile} disabled={busy} />
      {file ? (
        <div>
          <Button variant="primary" disabled={busy} onClick={() => save(file)}>
            {busy ? 'Uploading…' : current ? 'Replace the current form' : 'Save as request form'}
          </Button>
        </div>
      ) : null}
      <FormError className="mt-0">{setRequestForm.isError ? errorMessage(setRequestForm.error) : null}</FormError>
    </section>
  );
}
