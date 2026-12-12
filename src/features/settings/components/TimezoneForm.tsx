'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { TextInput } from '@/components/ui/form-controls';
import { FormField } from '@/components/ui/form-field';
import { updateTimezoneAction } from '@/features/settings/actions';

type TimezoneFormProps = {
  timezone: string;
};

export function TimezoneForm({ timezone }: TimezoneFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const value = formData.get('timezone');
    const nextTimezone = typeof value === 'string' ? value.trim() : '';

    setServerError(null);
    setSavedMessage(null);
    startTransition(async () => {
      const result = await updateTimezoneAction(nextTimezone);
      if (result.ok) {
        setSavedMessage('Time zone saved.');
      } else {
        setServerError(result.error);
      }
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
      {serverError ? <Alert tone="error">{serverError}</Alert> : null}

      <FormField
        id="timezone"
        label="Time zone (IANA name, for example Asia/Kolkata)"
      >
        <TextInput id="timezone" name="timezone" defaultValue={timezone} autoComplete="off" />
      </FormField>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {savedMessage ? (
          <p role="status" className="text-sm text-muted-foreground">
            {savedMessage}
          </p>
        ) : null}
        <Button type="submit" variant="primary" disabled={isPending}>
          {isPending ? 'Saving...' : 'Save time zone'}
        </Button>
      </div>
    </form>
  );
}
