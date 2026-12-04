'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { CertChip } from '@/components/lab';
import {
  Banner,
  Button,
  ButtonLink,
  Field,
  FieldGrid,
  FormError,
  Input,
  KeyValue,
  Panel,
  PanelBody,
  PanelFooter,
  PanelHeader,
  Textarea,
} from '@/components/ui';
import { LAB_BASICS_FIELDS } from '@/features/lab-application/forms';
import { isApiError } from '@/lib/api';
import { applyApiError } from '@/lib/forms';
import { CREATE_LAB_DEFAULTS, createLabResolver } from './forms';
import { useCreateLab } from './hooks';

/**
 * The admin creates a lab without an application: the organisation, the lab and its one user are created
 * at once, and the contact person gets an onboarding email with a link to sign in.
 */
export function CreateLabForm() {
  const create = useCreateLab();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: createLabResolver, defaultValues: CREATE_LAB_DEFAULTS });

  if (create.isSuccess) {
    const lab = create.data;
    return (
      <Panel className="max-w-[760px]">
        <PanelHeader>
          <h2>Lab created</h2>
        </PanelHeader>
        <PanelBody>
          <Banner tone="good" title={`${lab.name} is on Lab Connect.`}>
            We emailed {lab.contactEmail} an onboarding email with a link to sign in. After signing in with a one-time code, the lab adds its tests, prices,
            receiving slots and bank account, and can then be booked.
          </Banner>
          <KeyValue
            items={[
              { label: 'Lab', value: lab.name },
              { label: 'City', value: lab.city },
              { label: 'NABL', value: <CertChip lab={lab} /> },
              { label: 'Login', value: `${lab.contactName} · ${lab.contactEmail}` },
            ]}
          />
        </PanelBody>
        <PanelFooter>
          <Button
            onClick={() => {
              reset(CREATE_LAB_DEFAULTS);
              create.reset();
            }}
          >
            Create another lab
          </Button>
          <ButtonLink href="/admin/labs" variant="primary">
            Back to labs
          </ButtonLink>
        </PanelFooter>
      </Panel>
    );
  }

  const submit = handleSubmit((body) => {
    setFormError(null);
    create.mutate(body, {
      onError: (error) => {
        if (isApiError(error) && error.code === 'GSTIN_INVALID') {
          setError('gstin', { type: 'server', message: error.message }, { shouldFocus: true });
        } else if (isApiError(error) && error.code === 'EMAIL_ALREADY_REGISTERED') {
          setError('email', { type: 'server', message: error.message }, { shouldFocus: true });
        } else {
          setFormError(applyApiError(error, setError, LAB_BASICS_FIELDS));
        }
      },
    });
  });

  const busy = create.isPending;

  return (
    <form noValidate onSubmit={submit} className="max-w-[760px]">
      <Panel>
        <PanelHeader>
          <h2>Lab details</h2>
        </PanelHeader>
        <PanelBody>
          <FieldGrid>
            <Field label="Lab name" error={errors.labName?.message}>
              <Input autoComplete="off" {...register('labName')} />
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
              <Textarea rows={2} {...register('address')} />
            </Field>
            <Field label="City" error={errors.city?.message}>
              <Input {...register('city')} />
            </Field>
            <Field label="PIN code" error={errors.pincode?.message}>
              <Input inputMode="numeric" maxLength={6} {...register('pincode')} />
            </Field>
            <Field label="GSTIN" error={errors.gstin?.message}>
              <Input className="uppercase" autoCapitalize="characters" maxLength={15} {...register('gstin')} />
            </Field>
            <span className="max-[600px]:hidden" />
          </FieldGrid>
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader>
          <h2>Lab login</h2>
        </PanelHeader>
        <PanelBody>
          <FieldGrid>
            <Field label="Contact person" error={errors.contactName?.message}>
              <Input {...register('contactName')} />
            </Field>
            <Field label="Phone" error={errors.phone?.message}>
              <Input type="tel" inputMode="tel" {...register('phone')} />
            </Field>
            <Field
              label="Email"
              className="col-span-full"
              hint="The lab signs in with this address, using a one-time code we email to it."
              error={errors.email?.message}
            >
              <Input type="email" autoComplete="off" {...register('email')} />
            </Field>
          </FieldGrid>
        </PanelBody>
        <PanelFooter>
          <ButtonLink href="/admin/labs">Cancel</ButtonLink>
          <Button variant="primary" type="submit" disabled={busy}>
            {busy ? 'Creating…' : 'Create lab and send onboarding email'}
          </Button>
        </PanelFooter>
      </Panel>
      <FormError>{formError}</FormError>
    </form>
  );
}
