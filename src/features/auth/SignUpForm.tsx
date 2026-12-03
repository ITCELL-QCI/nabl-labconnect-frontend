'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { PASSWORD_MIN_LENGTH } from '@/contract';
import { Button, Field, FieldGrid, FormError, Input, Panel, PanelBody, PanelFooter, PanelHeader, Textarea } from '@/components/ui';
import { isApiError } from '@/lib/api';
import { applyApiError } from '@/lib/forms';
import { blockWhitespace, SIGNUP_DEFAULTS, SIGNUP_FIELDS, signupResolver } from './forms';
import { useSignup } from './hooks';

/** Buyer sign-up: the organisation, its one user and the first site samples are sent from. */
export function SignUpForm() {
  const signup = useSignup();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: signupResolver, defaultValues: SIGNUP_DEFAULTS });

  const submit = handleSubmit((body) => {
    setFormError(null);
    signup.mutate(body, {
      onError: (error) => {
        // Two business errors belong to one input each.
        if (isApiError(error) && error.code === 'EMAIL_ALREADY_REGISTERED') {
          setError('email', { type: 'server', message: error.message }, { shouldFocus: true });
        } else if (isApiError(error) && error.code === 'GSTIN_INVALID') {
          setError('gstin', { type: 'server', message: error.message }, { shouldFocus: true });
        } else {
          setFormError(applyApiError(error, setError, SIGNUP_FIELDS));
        }
      },
    });
  });

  const busy = signup.isPending || signup.isSuccess;

  return (
    <form noValidate onSubmit={submit} className="max-w-[760px]">
      <Panel>
        <PanelHeader>
          <h2>Your organisation</h2>
        </PanelHeader>
        <PanelBody>
          <FieldGrid>
            <Field label="Legal name" error={errors.legalName?.message}>
              <Input autoComplete="organization" placeholder="Apex Auto Components Pvt Ltd" {...register('legalName')} />
            </Field>
            <Field label="GSTIN" hint="15 characters, as on your GST certificate." error={errors.gstin?.message}>
              <Input className="uppercase" autoCapitalize="characters" maxLength={15} placeholder="27AAECA1234F1Z5" {...register('gstin')} />
            </Field>
          </FieldGrid>
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader>
          <h2>Your login</h2>
        </PanelHeader>
        <PanelBody>
          <FieldGrid>
            <Field label="Your name" error={errors.name?.message}>
              <Input autoComplete="name" {...register('name')} />
            </Field>
            <Field label="Phone" error={errors.phone?.message}>
              <Input type="tel" autoComplete="tel" inputMode="tel" placeholder="9876543210" {...register('phone')} />
            </Field>
            <Field label="Work email" hint="You sign in with this." error={errors.email?.message}>
              <Input type="email" autoComplete="username" {...register('email')} />
            </Field>
            <Field
              label="Password"
              hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
              error={errors.password?.message}
            >
              <Input type="password" autoComplete="new-password" onInput={blockWhitespace} {...register('password')} />
            </Field>
          </FieldGrid>
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader>
          <h2>First site</h2>
        </PanelHeader>
        <PanelBody>
          <p className="mb-[14px] text-[13px] text-muted">
            The place your samples are sent from. Search shows each lab’s distance from it when you add coordinates.
          </p>
          <FieldGrid>
            <Field label="Site name" error={errors.site?.label?.message}>
              <Input placeholder="Chakan plant" {...register('site.label')} />
            </Field>
            <Field label="City" error={errors.site?.city?.message}>
              <Input autoComplete="address-level2" {...register('site.city')} />
            </Field>
            <Field label="Address" className="col-span-full" error={errors.site?.address?.message}>
              <Textarea rows={2} autoComplete="street-address" {...register('site.address')} />
            </Field>
            <Field label="PIN code" error={errors.site?.pincode?.message}>
              <Input inputMode="numeric" maxLength={6} autoComplete="postal-code" {...register('site.pincode')} />
            </Field>
            <span className="max-[600px]:hidden" />
            <Field label="Latitude" optional error={errors.site?.lat?.message}>
              <Input inputMode="decimal" placeholder="18.7606" {...register('site.lat')} />
            </Field>
            <Field label="Longitude" optional error={errors.site?.lng?.message}>
              <Input inputMode="decimal" placeholder="73.8636" {...register('site.lng')} />
            </Field>
          </FieldGrid>
        </PanelBody>
        <PanelFooter>
          <span className="text-[14px]">
            Already have an account? <Link href="/login">Sign in</Link>
          </span>
          <Button variant="primary" type="submit" disabled={busy}>
            {busy ? 'Creating account…' : 'Create account'}
          </Button>
        </PanelFooter>
      </Panel>
      <FormError>{formError}</FormError>
    </form>
  );
}
