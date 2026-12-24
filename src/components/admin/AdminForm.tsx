"use client";

import { useActionState, type ReactNode } from "react";

import type { ActionState } from "@/app/admin/actions";

import styles from "./admin.module.css";

type AdminFormProps = {
  action: (formData: FormData) => Promise<ActionState>;
  children: ReactNode;
  className?: string;
};

/**
 * Wraps a one-argument server action in useActionState so validation errors
 * and success messages render inside the form instead of an error page.
 * The action itself still receives the raw FormData as its only argument.
 */
export default function AdminForm({ action, children, className }: AdminFormProps) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    async (_prevState, formData) => action(formData),
    {},
  );

  return (
    <form action={formAction} className={className} aria-busy={pending}>
      {state.error ? (
        <p role="alert" className={styles.errorBox}>
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p role="status" className={styles.okBox}>
          {state.ok}
        </p>
      ) : null}
      {children}
    </form>
  );
}
