'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { OTP_LENGTH, OTP_TTL_MINUTES } from '@/contract';
import { Button, Field, FormError, Input } from '@/components/ui';
import { applyApiError, errorMessage } from '@/lib/forms';
import { codeResolver, type CodeStepValues } from './forms';

/** Seconds before another code may be asked for. */
const RESEND_AFTER_SECONDS = 30;

interface OtpCodeStepProps {
  /** Where the code was sent. */
  email: string;
  /** What the code is for, said before "we have emailed…". Defaults to a plain sentence. */
  intro?: ReactNode;
  submitLabel: string;
  busyLabel: string;
  /** True while the code is being checked, and after success until the next page has loaded. */
  busy: boolean;
  /** Sends the code. A rejection is shown under the input. */
  onSubmit: (code: string) => Promise<unknown>;
  /** Asks for a new code. */
  onResend: () => Promise<unknown>;
  backLabel: string;
  onBack: () => void;
}

/** The second step of sign-in and sign-up: type the emailed code, ask for a new one, or go back. */
export function OtpCodeStep({
  email,
  intro,
  submitLabel,
  busyLabel,
  busy,
  onSubmit,
  onResend,
  backLabel,
  onBack,
}: OtpCodeStepProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [wait, setWait] = useState(RESEND_AFTER_SECONDS);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({
    resolver: codeResolver,
    defaultValues: { code: '' } satisfies CodeStepValues,
  });

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const submit = handleSubmit(async ({ code }) => {
    setFormError(null);
    setNotice(null);
    try {
      await onSubmit(code);
    } catch (error) {
      setFormError(applyApiError(error, setError, ['code']));
    }
  });

  const sendAgain = async () => {
    setFormError(null);
    setNotice(null);
    setResending(true);
    try {
      await onResend();
      reset({ code: '' });
      setWait(RESEND_AFTER_SECONDS);
      setNotice('We sent a new code. Earlier codes no longer work.');
    } catch (error) {
      setFormError(errorMessage(error));
    } finally {
      setResending(false);
    }
  };

  return (
    <form noValidate className="grid gap-3" onSubmit={submit}>
      <p className="text-[14px]">
        {intro ?? 'We have emailed'} a {OTP_LENGTH}-digit code to <strong>{email}</strong>. It is valid for{' '}
        {OTP_TTL_MINUTES} minutes.
      </p>
      <Field label="Code" error={errors.code?.message}>
        <Input
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={OTP_LENGTH}
          placeholder={'0'.repeat(OTP_LENGTH)}
          className="tracking-[.3em]"
          autoFocus
          {...register('code')}
        />
      </Field>
      {notice ? <p className="text-[13px] text-muted">{notice}</p> : null}
      <FormError className="mt-0">{formError}</FormError>
      <Button variant="primary" type="submit" disabled={busy}>
        {busy ? busyLabel : submitLabel}
      </Button>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
        <Button variant="link" size="sm" onClick={onBack} disabled={busy}>
          {backLabel}
        </Button>
        <Button variant="link" size="sm" onClick={sendAgain} disabled={busy || resending || wait > 0}>
          {resending ? 'Sending…' : wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}
        </Button>
      </div>
    </form>
  );
}
