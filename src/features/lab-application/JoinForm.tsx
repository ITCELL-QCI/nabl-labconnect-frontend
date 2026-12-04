'use client';

import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  Banner,
  Button,
  ButtonLink,
  Field,
  FieldGrid,
  FileListUpload,
  FileUpload,
  FormError,
  Icon,
  Input,
  KeyValue,
  Panel,
  PanelBody,
  PanelFooter,
  PanelHeader,
  Textarea,
  buttonClasses,
} from '@/components/ui';
import { isApiError } from '@/lib/api';
import { applyApiError, errorMessage } from '@/lib/forms';
import { formatDateTime } from '@/lib/format';
import { LAB_APPLICATION_DEFAULTS, LAB_BASICS_FIELDS, labApplicationResolver } from './forms';
import { useLabApplicationTemplate, useSubmitLabApplication } from './hooks';

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <h2 className="flex items-center gap-[10px]">
      <span className="grid h-6 w-6 flex-none place-items-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent">
        {n}
      </span>
      {children}
    </h2>
  );
}

/** Step 1: the platform's application PDF, behind a short-lived link from the API. */
function TemplateDownload() {
  const template = useLabApplicationTemplate();
  if (template.isPending) return <p className="text-[14px] text-muted">Getting the application form…</p>;
  if (template.isError) {
    return (
      <Banner tone="bad" title="Could not get the application form." flush>
        {errorMessage(template.error)}{' '}
        <Button variant="link" onClick={() => template.refetch()}>
          Try again
        </Button>
      </Banner>
    );
  }
  const link = template.data.template;
  if (!link) {
    return (
      <Banner tone="warn" title="The application form is not available yet." flush>
        Lab Connect has not published it. Please come back later.
      </Banner>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <a href={link.url} target="_blank" rel="noopener" download={link.fileName} className={buttonClasses('default')}>
        <Icon name="doc" /> Download application form (PDF)
      </a>
      <span className="text-[13px] text-muted">Fill it in, sign it, and scan or save it as a PDF.</span>
    </div>
  );
}

/** The public lab application: download the PDF, type the basic fields, attach the filled PDF and documents. */
export function JoinForm() {
  const submitApplication = useSubmitLabApplication();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    getValues,
    formState: { errors },
  } = useForm({ resolver: labApplicationResolver, defaultValues: LAB_APPLICATION_DEFAULTS });

  if (submitApplication.isSuccess) {
    const receipt = submitApplication.data;
    return (
      <Panel className="max-w-[760px]">
        <PanelHeader>
          <h2>Application received</h2>
        </PanelHeader>
        <PanelBody>
          <Banner tone="good" title="Thank you.">
            We have your application and will review the form and documents you sent.
          </Banner>
          <KeyValue
            items={[
              { label: 'Reference', value: receipt.id },
              { label: 'Received', value: formatDateTime(receipt.createdAt) },
              { label: 'Decision sent to', value: getValues('email') },
            ]}
          />
          <p className="text-[14px] text-muted">
            When the application is approved, the contact person gets an email with a link to sign in, using a
            one-time code sent to this email. After signing in, the lab adds its tests, prices, receiving slots and bank account, and can then be booked.
          </p>
        </PanelBody>
        <PanelFooter>
          <span />
          <ButtonLink href="/login">Back to sign in</ButtonLink>
        </PanelFooter>
      </Panel>
    );
  }

  const submit = handleSubmit((basics) => {
    setFormError(null);
    const { applicationForm, documents } = getValues();
    if (!applicationForm) return;
    submitApplication.mutate(
      { basics, applicationForm, documents },
      {
        onError: (error) => {
          if (isApiError(error) && error.code === 'GSTIN_INVALID') {
            setError('gstin', { type: 'server', message: error.message }, { shouldFocus: true });
          } else {
            setFormError(applyApiError(error, setError, LAB_BASICS_FIELDS));
          }
        },
      },
    );
  });

  const busy = submitApplication.isPending;

  return (
    <form noValidate onSubmit={submit} className="max-w-[760px]">
      <Panel>
        <PanelHeader>
          <Step n={1}>Download the application form</Step>
        </PanelHeader>
        <PanelBody>
          <TemplateDownload />
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader>
          <Step n={2}>Tell us about the lab</Step>
        </PanelHeader>
        <PanelBody>
          <FieldGrid>
            <Field label="Lab name" error={errors.labName?.message}>
              <Input autoComplete="organization" {...register('labName')} />
            </Field>
            <Field label="NABL certificate number" error={errors.nablCertNo?.message}>
              <Input placeholder="TC-7781" {...register('nablCertNo')} />
            </Field>
            <Field label="Certificate valid from" error={errors.validFrom?.message}>
              <Input type="date" {...register('validFrom')} />
            </Field>
            <Field label="Certificate valid till" error={errors.validTo?.message}>
              <Input type="date" {...register('validTo')} />
            </Field>
            <Field label="Address" className="col-span-full" error={errors.address?.message}>
              <Textarea rows={2} autoComplete="street-address" {...register('address')} />
            </Field>
            <Field label="City" error={errors.city?.message}>
              <Input autoComplete="address-level2" {...register('city')} />
            </Field>
            <Field label="PIN code" error={errors.pincode?.message}>
              <Input inputMode="numeric" maxLength={6} autoComplete="postal-code" {...register('pincode')} />
            </Field>
            <Field label="GSTIN" error={errors.gstin?.message}>
              <Input className="uppercase" autoCapitalize="characters" maxLength={15} {...register('gstin')} />
            </Field>
            <span className="max-[600px]:hidden" />
            <Field label="Contact person" error={errors.contactName?.message}>
              <Input autoComplete="name" {...register('contactName')} />
            </Field>
            <Field label="Phone" error={errors.phone?.message}>
              <Input type="tel" inputMode="tel" autoComplete="tel" {...register('phone')} />
            </Field>
            <Field
              label="Email"
              className="col-span-full"
              hint="The lab signs in with this address once the application is approved."
              error={errors.email?.message}
            >
              <Input type="email" autoComplete="email" {...register('email')} />
            </Field>
          </FieldGrid>
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader>
          <Step n={3}>Upload the filled form and documents</Step>
        </PanelHeader>
        <PanelBody className="grid gap-[14px]">
          <Field label="Filled application form" error={errors.applicationForm?.message}>
            <Controller
              control={control}
              name="applicationForm"
              render={({ field }) => <FileUpload value={field.value} onChange={field.onChange} disabled={busy} />}
            />
          </Field>
          <Field
            label="Supporting documents"
            optional
            hint="NABL certificate and scope, GST certificate, authorisation letter."
          >
            <Controller
              control={control}
              name="documents"
              render={({ field }) => (
                <FileListUpload value={field.value} onChange={field.onChange} kinds={['pdf', 'image']} disabled={busy} />
              )}
            />
          </Field>
        </PanelBody>
        <PanelFooter>
          <span className="text-[13px] text-muted">Lab Connect reviews every application before a lab is listed.</span>
          <Button variant="primary" type="submit" disabled={busy}>
            {busy ? 'Sending…' : 'Submit application'}
          </Button>
        </PanelFooter>
      </Panel>
      <FormError>{formError}</FormError>
    </form>
  );
}
