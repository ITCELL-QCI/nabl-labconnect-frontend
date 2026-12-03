'use client';

import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { PASSWORD_MIN_LENGTH } from '@/contract';
import { Banner, Button, ButtonLink, Field, FormError, Input, Panel, PanelBody } from '@/components/ui';
import { applyApiError } from '@/lib/forms';
import { LOGIN_PATH } from '@/lib/routes';
import { blockWhitespace, setPasswordResolver } from './forms';
import { useSetPassword } from './hooks';

/** Where an invited lab user lands from the email link: choose a password, then sign in. */
export function SetPasswordForm() {
  const token = useSearchParams().get('token') ?? '';
  const setPassword = useSetPassword();
  const [formError, setFormError] = useState<string | null>(null);
  const resolver = useMemo(() => setPasswordResolver(token), [token]);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver, defaultValues: { password: '', confirm: '' } });

  if (!token) {
    return (
      <Panel className="max-w-[520px]">
        <PanelBody>
          <Banner tone="bad" title="This link is incomplete." flush>
            Open the link from your invitation email again, or copy the whole address into the browser.
          </Banner>
        </PanelBody>
      </Panel>
    );
  }

  if (setPassword.isSuccess) {
    return (
      <Panel className="max-w-[520px]">
        <PanelBody>
          <Banner tone="good" title="Password saved.">
            You can now sign in with your email and the new password.
          </Banner>
          <ButtonLink href={LOGIN_PATH} variant="primary">
            Go to sign in
          </ButtonLink>
        </PanelBody>
      </Panel>
    );
  }

  const submit = handleSubmit((body) => {
    setFormError(null);
    setPassword.mutate(body, {
      onError: (error) => setFormError(applyApiError(error, setError, ['password'])),
    });
  });

  return (
    <Panel className="max-w-[520px]">
      <form noValidate className="grid gap-3 px-[18px] py-4" onSubmit={submit}>
        <Field label="New password" hint={`At least ${PASSWORD_MIN_LENGTH} characters.`} error={errors.password?.message}>
          <Input type="password" autoComplete="new-password" onInput={blockWhitespace} {...register('password')} />
        </Field>
        <Field label="Type it again" error={errors.confirm?.message}>
          <Input type="password" autoComplete="new-password" onInput={blockWhitespace} {...register('confirm')} />
        </Field>
        <FormError className="mt-0">{formError}</FormError>
        <Button variant="primary" type="submit" disabled={setPassword.isPending}>
          {setPassword.isPending ? 'Saving…' : 'Set password'}
        </Button>
      </form>
    </Panel>
  );
}
