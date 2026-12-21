'use client';

import { useEffect, useId, type ReactNode } from 'react';
import { useToastContext, type ToastScope, type ToastTone } from '@/components/ui/toast';

type AlertProps = {
  tone?: ToastTone;
  scope?: ToastScope;
  children: ReactNode;
};

export function Alert({ tone = 'error', scope = 'global', children }: AlertProps) {
  const id = useId();
  const { show, dismiss } = useToastContext();

  useEffect(() => {
    show({ id, message: children, tone, scope });
    return () => dismiss(id);
  }, [children, dismiss, id, scope, show, tone]);

  return null;
}
