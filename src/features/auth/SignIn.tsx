'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button, Field, FormError, Input, Panel } from '@/components/ui';
import type { LoginChallenge } from '@/contract';
import { isApiError } from '@/lib/api';
import { formatCountdown } from '@/lib/format';
import { applyApiError, errorMessage } from '@/lib/forms';
import { useNow } from '@/lib/use-now';
import { blockWhitespace, loginCodeResolver, loginResolver, type LoginCodeFormValues, type LoginFormValues } from './forms';
import { useLogin, useResendLoginCode, useVerifyLogin } from './hooks';

/** Errors after which the open sign-in is gone and the person must enter the password again. */
const RESTART_CODES = new Set(['OTP_EXPIRED', 'OTP_TOO_MANY_ATTEMPTS', 'INVALID_CREDENTIALS', 'RATE_LIMITED']);

/**
 * Sign-in in two steps: email and password, then the 6-digit code the API emails. The links to
 * sign-up and the lab application sit under the form.
 */
export function SignIn() {
  const [challenge, setChallenge] = useState<LoginChallenge | null>(null);
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const restart = (message: string | null) => {
    setChallenge(null);
    setNotice(message);
  };

  return (
    <>
      <Panel>
        {challenge ? (
          <CodeStep challenge={challenge} onChallenge={setChallenge} onRestart={restart} />
        ) : (
          <PasswordStep
            defaultEmail={email}
            notice={notice}
            onChallenge={(next, typedEmail) => {
              setEmail(typedEmail);
              setNotice(null);
              setChallenge(next);
            }}
          />
        )}
      </Panel>
      <p className="text-[14px]">
        New here? <Link href="/signup">Create a buyer account</Link> or <Link href="/join">join as a lab</Link>.
      </p>
    </>
  );
}

function PasswordStep({
  defaultEmail,
  notice,
  onChallenge,
}: {
  defaultEmail: string;
  notice: string | null;
  onChallenge: (challenge: LoginChallenge, email: string) => void;
}) {
  const login = useLogin();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: loginResolver, defaultValues: { email: defaultEmail, password: '' } satisfies LoginFormValues });

  const submit = handleSubmit((body) => {
    setFormError(null);
    login.mutate(body, {
      onSuccess: (challenge) => onChallenge(challenge, body.email),
      onError: (error) => setFormError(applyApiError(error, setError, ['email', 'password'])),
    });
  });

  return (
    <form noValidate className="grid gap-3 px-[18px] py-4" onSubmit={submit}>
      <Field label="Email" error={errors.email?.message}>
        <Input type="email" autoComplete="username" placeholder="you@company.com" {...register('email')} />
      </Field>
      <Field label="Password" error={errors.password?.message}>
        <Input type="password" autoComplete="current-password" onInput={blockWhitespace} {...register('password')} />
      </Field>
      <FormError className="mt-0">{formError ?? notice}</FormError>
      <Button variant="primary" type="submit" disabled={login.isPending}>
        {login.isPending ? 'Checking…' : 'Sign in'}
      </Button>
    </form>
  );
}

function CodeStep({
  challenge,
  onChallenge,
  onRestart,
}: {
  challenge: LoginChallenge;
  onChallenge: (challenge: LoginChallenge) => void;
  onRestart: (message: string | null) => void;
}) {
  const verify = useVerifyLogin();
  const resend = useResendLoginCode();
  const now = useNow(1000);
  const [formError, setFormError] = useState<string | null>(null);
  const [sentAgain, setSentAgain] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({
    resolver: loginCodeResolver(challenge.challengeId),
    defaultValues: { code: '' } satisfies LoginCodeFormValues,
  });

  const submit = handleSubmit((body) => {
    setFormError(null);
    verify.mutate(body, {
      onError: (error) => {
        if (isApiError(error) && RESTART_CODES.has(error.code)) return onRestart(error.message);
        if (isApiError(error) && error.code === 'OTP_INVALID') {
          const left = (error.details as { attemptsLeft?: number } | undefined)?.attemptsLeft;
          const message = left ? `${error.message} ${left} ${left === 1 ? 'try' : 'tries'} left.` : error.message;
          return setError('code', { type: 'server', message });
        }
        setFormError(applyApiError(error, setError, ['code']));
      },
    });
  });

  const sendAgain = () => {
    setFormError(null);
    setSentAgain(false);
    resend.mutate(
      { challengeId: challenge.challengeId },
      {
        onSuccess: (next) => {
          reset({ code: '' });
          setSentAgain(true);
          onChallenge(next);
        },
        onError: (error) => {
          if (isApiError(error) && error.code === 'OTP_EXPIRED') return onRestart(error.message);
          setFormError(errorMessage(error));
        },
      },
    );
  };

  // The page keeps showing the form until the role's home has loaded.
  const busy = verify.isPending || verify.isSuccess;
  const expired = now >= Date.parse(challenge.expiresAt);
  const resendAt = challenge.resendAvailableAt ? Date.parse(challenge.resendAvailableAt) : null;

  return (
    <form noValidate className="grid gap-3 px-[18px] py-4" onSubmit={submit}>
      <p className="text-[14px]">
        We sent a 6-digit code to <strong>{challenge.maskedEmail}</strong>.{' '}
        {expired ? 'It has expired: send a new one.' : `It expires in ${formatCountdown(challenge.expiresAt, now)}.`}
      </p>
      <Field label="Login code" error={errors.code?.message}>
        <Input
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="000000"
          maxLength={9}
          autoFocus
          className="font-mono tracking-[.3em]"
          {...register('code')}
        />
      </Field>
      <FormError className="mt-0">{formError}</FormError>
      {sentAgain && !formError ? <p className="text-[13px] text-muted">A new code is on its way. The old one no longer works.</p> : null}
      <Button variant="primary" type="submit" disabled={busy}>
        {busy ? 'Signing in…' : 'Verify and sign in'}
      </Button>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
        {resendAt === null ? (
          <span className="text-muted">No more codes can be sent for this sign-in.</span>
        ) : now < resendAt ? (
          <span className="text-muted">Resend code in {formatCountdown(resendAt, now)}</span>
        ) : (
          <Button variant="link" size="sm" onClick={sendAgain} disabled={resend.isPending}>
            {resend.isPending ? 'Sending…' : 'Resend code'}
          </Button>
        )}
        <Button variant="link" size="sm" onClick={() => onRestart(null)}>
          Use a different account
        </Button>
      </div>
    </form>
  );
}
