'use client';

import Link from 'next/link';
import { useLayoutEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button, Field, FormError, Input, Panel } from '@/components/ui';
import { applyApiError } from '@/lib/forms';
import { emailStepResolver, type EmailStepValues } from './forms';
import { useLogin, useRequestOtp } from './hooks';
import { OtpCodeStep } from './OtpCodeStep';

/** Step 1: the email the code is sent to. */
function EmailStep({ initialEmail, onSent }: { initialEmail: string; onSent: (email: string) => void }) {
  const requestOtp = useRequestOtp();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: emailStepResolver,
    defaultValues: { email: initialEmail } satisfies EmailStepValues,
  });

  const submit = handleSubmit((body) => {
    setFormError(null);
    requestOtp.mutate(body, {
      onSuccess: () => onSent(body.email),
      onError: (error) => setFormError(applyApiError(error, setError, ['email'])),
    });
  });

  return (
    <form noValidate className="grid gap-3 px-[18px] py-4" onSubmit={submit}>
      <Field label="Email" error={errors.email?.message}>
        <Input type="email" autoComplete="username" placeholder="you@company.com" autoFocus {...register('email')} />
      </Field>
      <FormError className="mt-0">{formError}</FormError>
      <Button variant="primary" type="submit" disabled={requestOtp.isPending}>
        {requestOtp.isPending ? 'Sending code…' : 'Send sign-in code'}
      </Button>
    </form>
  );
}

/** Step 2: the code from the email. */
function CodeStep({ email, onChangeEmail }: { email: string; onChangeEmail: () => void }) {
  const login = useLogin();
  const resend = useRequestOtp();
  return (
    <div className="px-[18px] py-4">
      <OtpCodeStep
        email={email}
        intro="If this email has an account, we have emailed"
        submitLabel="Sign in"
        busyLabel="Signing in…"
        // The page keeps showing the form until the role's home has loaded.
        busy={login.isPending || login.isSuccess}
        onSubmit={(code) => login.mutateAsync({ email, code })}
        onResend={() => resend.mutateAsync({ email })}
        backLabel="Use a different email"
        onBack={onChangeEmail}
      />
    </div>
  );
}

/** Passwordless sign-in: email, then the one-time code sent to it. Links to sign-up and the lab application. */
export function SignIn() {
  const [email, setEmail] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  /** Bumped to start the email step afresh. */
  const [attempt, setAttempt] = useState(0);

  // Next.js keeps this page mounted but hidden (React Activity) after navigating away, e.g. after signing in.
  // Start over whenever it is hidden, so signing out does not bring back the old code step or "Signing in…".
  useLayoutEffect(
    () => () => {
      setCodeSent(false);
      setEmail('');
      setAttempt((n) => n + 1);
    },
    [],
  );

  return (
    <>
      <Panel key={attempt}>
        {codeSent ? (
          <CodeStep email={email} onChangeEmail={() => setCodeSent(false)} />
        ) : (
          <EmailStep
            initialEmail={email}
            onSent={(sentTo) => {
              setEmail(sentTo);
              setCodeSent(true);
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
