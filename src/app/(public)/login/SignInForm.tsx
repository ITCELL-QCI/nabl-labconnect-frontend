'use client';

import { useState } from 'react';
import { Button, Field, FormError, Input, Panel } from '@/components/ui';

/** The sign-in form as it will look. It is not connected yet: phase F1 wires it to the API. */
export function SignInForm() {
  const [message, setMessage] = useState<string | null>(null);
  return (
    <Panel>
      <form
        noValidate
        className="grid gap-3 px-[18px] py-4"
        onSubmit={(event) => {
          event.preventDefault();
          setMessage('Sign-in is not connected yet (phase F1). Use a demo account below.');
        }}
      >
        <Field label="Email">
          <Input name="email" type="email" autoComplete="username" placeholder="ramesh@apexauto.in" />
        </Field>
        <Field label="Password">
          <Input name="password" type="password" autoComplete="current-password" />
        </Field>
        <FormError className="mt-0">{message}</FormError>
        <Button variant="primary" type="submit">
          Sign in
        </Button>
      </form>
    </Panel>
  );
}
