'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { ROLE_LABEL } from '@/components/shell';
import { Button, Field, FormError, Input, Panel } from '@/components/ui';
import { applyApiError } from '@/lib/forms';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from './demo-accounts';
import { loginResolver, type LoginFormValues } from './forms';
import { useLogin } from './hooks';

const SHOW_DEMO_ACCOUNTS = process.env.NODE_ENV !== 'production';

/** The sign-in form, the links to sign-up, and (outside production builds) the demo accounts that fill it. */
export function SignIn() {
  const login = useLogin();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    setFocus,
    clearErrors,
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
            <Input type="email" autoComplete="username" placeholder="ramesh@apexauto.in" {...register('email')} />
          </Field>
          <Field label="Password" error={errors.password?.message}>
            <Input type="password" autoComplete="current-password" {...register('password')} />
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
      {SHOW_DEMO_ACCOUNTS ? (
        <div className="grid gap-2">
          <h3>Demo accounts</h3>
          <p className="text-[13px] text-muted">
            Seeded users for local testing. Choosing one fills the form; every password is <b>{DEMO_PASSWORD}</b>.
          </p>
          {DEMO_ACCOUNTS.map((account) => (
            <button
              key={account.role}
              type="button"
              onClick={() => {
                clearErrors();
                setFormError(null);
                setValue('email', account.email);
                setValue('password', DEMO_PASSWORD);
                setFocus('password');
              }}
              className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-line bg-surface px-[14px] py-3 text-left text-ink hover:border-accent"
            >
              <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent">
                {account.initials}
              </span>
              <span>
                <b>{ROLE_LABEL[account.role]}</b> · {account.name}
                <span className="block text-[12.5px] text-muted">{account.blurb}</span>
              </span>
              <span className="text-[13px] text-muted max-[520px]:hidden">{account.email}</span>
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}
