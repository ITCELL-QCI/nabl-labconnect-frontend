'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  Button,
  Field,
  FieldGrid,
  FormError,
  Input,
  Panel,
  PanelBody,
  PanelFooter,
  PanelHeader,
  Textarea,
} from '@/components/ui';
import type { SignupDetails } from '@/contract';
import { isApiError } from '@/lib/api';
import { applyApiError } from '@/lib/forms';
import { SIGNUP_DEFAULTS, SIGNUP_FIELDS, signupResolver } from './forms';
import { useRequestSignupOtp, useSignup } from './hooks';
import { OtpCodeStep } from './OtpCodeStep';

/**
 * Buyer sign-up: the organisation, its one user and the first site samples are sent from.
 * Two steps: the details are checked and a code is emailed to the address; the account is
 * created only with that code. The details form stays mounted, so "Edit details" keeps what was typed.
 */
export function SignUpForm() {
  const requestCode = useRequestSignupOtp();
  const signup = useSignup();
  const [formError, setFormError] = useState<string | null>(null);
  /** The checked details, once a code has been sent for them. */
  const [details, setDetails] = useState<SignupDetails | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: signupResolver, defaultValues: SIGNUP_DEFAULTS });

  // Next.js keeps this page mounted but hidden (React Activity) after navigating away. Once an account
  // has been created, start over when the page is hidden, so it does not come back on the code step or
  // with the last person's details. A half-filled form is kept.
  const created = useRef(false);
  useEffect(() => {
    created.current = signup.isSuccess;
  }, [signup.isSuccess]);
  const resetSignup = signup.reset;
  const resetRequest = requestCode.reset;
  useLayoutEffect(
    () => () => {
      if (!created.current) return;
      created.current = false;
      setDetails(null);
      setFormError(null);
      reset(SIGNUP_DEFAULTS);
      resetSignup();
      resetRequest();
    },
    [reset, resetSignup, resetRequest],
  );

  /** Puts an error about the details on its input. False when it is not about the details. */
  const showDetailsError = (error: unknown): boolean => {
    // Two business errors belong to one input each.
    if (isApiError(error) && error.code === 'EMAIL_ALREADY_REGISTERED') {
      setError('email', { type: 'server', message: error.message }, { shouldFocus: true });
    } else if (isApiError(error) && error.code === 'GSTIN_INVALID') {
      setError('gstin', { type: 'server', message: error.message }, { shouldFocus: true });
    } else if (isApiError(error) && error.code === 'VALIDATION_FAILED') {
      setFormError(applyApiError(error, setError, SIGNUP_FIELDS));
    } else {
      return false;
    }
    return true;
  };

  const submit = handleSubmit((body) => {
    setFormError(null);
    requestCode.mutate(body, {
      onSuccess: () => setDetails(body),
      onError: (error) => {
        if (!showDetailsError(error)) setFormError(applyApiError(error, setError, SIGNUP_FIELDS));
      },
    });
  });

  /** Creates the account. An error about the details goes back to the form; others stay with the code. */
  const verify = async (verified: SignupDetails, code: string) => {
    try {
      await signup.mutateAsync({ ...verified, code });
    } catch (error) {
      if (!showDetailsError(error)) throw error;
      setDetails(null);
    }
  };

  return (
    <>
      {details ? (
        <Panel className="max-w-[560px]">
          <PanelHeader>
            <h2>Verify your email</h2>
          </PanelHeader>
          <PanelBody>
            <OtpCodeStep
              email={details.email}
              submitLabel="Verify and create account"
              busyLabel="Creating account…"
              // The page keeps showing the form until the buyer's home has loaded.
              busy={signup.isPending || signup.isSuccess}
              onSubmit={(code) => verify(details, code)}
              onResend={() => requestCode.mutateAsync(details)}
              backLabel="Edit details"
              onBack={() => setDetails(null)}
            />
          </PanelBody>
        </Panel>
      ) : null}
      <form noValidate onSubmit={submit} className={details ? 'hidden' : 'max-w-[760px]'}>
        <Panel>
          <PanelHeader>
            <h2>Your organisation</h2>
          </PanelHeader>
          <PanelBody>
            <FieldGrid>
              <Field label="Legal name" error={errors.legalName?.message}>
                <Input
                  autoComplete="organization"
                  placeholder="Apex Auto Components Pvt Ltd"
                  {...register('legalName')}
                />
              </Field>
              <Field label="GSTIN" hint="15 characters, as on your GST certificate." error={errors.gstin?.message}>
                <Input
                  className="uppercase"
                  autoCapitalize="characters"
                  maxLength={15}
                  placeholder="27AAECA1234F1Z5"
                  {...register('gstin')}
                />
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
              <Field
                label="Work email"
                hint="We email a code to this address to verify it, and each time you sign in."
                error={errors.email?.message}
              >
                <Input type="email" autoComplete="username" {...register('email')} />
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
            <Button variant="primary" type="submit" disabled={requestCode.isPending}>
              {requestCode.isPending ? 'Checking…' : 'Continue'}
            </Button>
          </PanelFooter>
        </Panel>
        <FormError>{formError}</FormError>
      </form>
    </>
  );
}
