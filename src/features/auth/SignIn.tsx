'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button, Field, FormError, Input, Panel } from '@/components/ui';
import { applyApiError } from '@/lib/forms';
import { blockWhitespace, loginResolver, type LoginFormValues } from './forms';
import { useLogin } from './hooks';

/** The sign-in form and the links to sign-up and the lab application. */
export function SignIn() {
  const login = useLogin();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: loginResolver, defaultValues: { email: '', password: '' } satisfies LoginFormValues });

  const submit = handleSubmit((body) => {
    setFormError(null);
    login.mutate(body, { onError: (error) => setFormError(applyApiError(error, setError, ['email', 'password'])) });
  });

  // The page keeps showing the form until the role's home has loaded.
  const busy = login.isPending || login.isSuccess;

  return (
    <>
      <Panel>
        <form noValidate className="grid gap-3 px-[18px] py-4" onSubmit={submit}>
          <Field label="Email" error={errors.email?.message}>
            <Input type="email" autoComplete="username" placeholder="you@company.com" {...register('email')} />
          </Field>
          <Field label="Password" error={errors.password?.message}>
            <Input type="password" autoComplete="current-password" onInput={blockWhitespace} {...register('password')} />
          </Field>
          <FormError className="mt-0">{formError}</FormError>
          <Button variant="primary" type="submit" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
      </Panel>
      <p className="text-[14px]">
        New here? <Link href="/signup">Create a buyer account</Link> or <Link href="/join">join as a lab</Link>.
      </p>
    </>
  );
}
