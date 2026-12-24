"use client";

import { useEffect, useId, useState } from "react";

import formStyles from "./MeridianForm.module.css";
import styles from "./WaitlistCapture.module.css";
import TurnstileWidget from "./store/TurnstileWidget";
import { trackEvent } from "@/lib/analytics-client";
import {
  buildWaitlistPayload,
  submitWaitlist,
  type WaitlistPayload,
} from "@/lib/meridian-forms";

type WaitlistFormProps = {
  apiOrigin: string;
  siteKey?: string;
};

type FieldError = { field: string; message: string } | null;

export default function WaitlistForm({ apiOrigin, siteKey = "" }: WaitlistFormProps) {
  const idPrefix = useId();
  const emailId = `${idPrefix}-email`;
  const consentId = `${idPrefix}-consent`;
  const errorId = `${idPrefix}-error`;
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [token, setToken] = useState("");
  const [resetKey, setResetKey] = useState(0);
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<FieldError>(null);

  useEffect(() => {
    trackEvent("waitlist_view");
  }, []);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (pending) {
      return;
    }
    setError(null);
    const built = buildWaitlistPayload({
      email,
      consent,
      turnstileToken: token,
    });
    if (!built.ok) {
      setError({ field: built.field, message: built.message });
      return;
    }
    setPending(true);
    const outcome = await submitWaitlist(apiOrigin, built.payload as WaitlistPayload);
    setPending(false);
    if (outcome.kind === "success") {
      setSuccess(outcome.text);
      trackEvent("waitlist_submit");
      return;
    }
    setError({ field: outcome.field ?? "form", message: outcome.text });
    setResetKey((value) => value + 1);
  }

  if (success) {
    return (
      <div className={styles.state}>
        <span className={`chip ${styles.chip}`}>CHECK YOUR INBOX</span>
        <p className={styles.title}>Signup received.</p>
        <p className={styles.text} role="status">
          {success}
        </p>
        <p className={styles.fine}>
          Double opt-in: your address is not on the list until you open the link in that email.
        </p>
      </div>
    );
  }

  const emailError = error?.field === "email" ? error.message : null;
  const consentError = error?.field === "consent" ? error.message : null;
  const turnstileError = error?.field === "turnstile" ? error.message : null;
  const formError =
    error && !["email", "consent", "turnstile"].includes(error.field) ? error.message : null;

  return (
    <div className={styles.state}>
      <span className={`chip ${styles.chip}`}>WAITLIST OPEN</span>
      <p className={styles.title}>One field. Double opt-in.</p>
      <p className={styles.text}>
        A launch notice when Meridian opens and occasional build notes. Unsubscribe from any
        email.
      </p>

      {formError ? (
        <p className={formStyles.errorBox} role="alert">
          {formError}
        </p>
      ) : null}

      <form className={formStyles.form} onSubmit={onSubmit} noValidate aria-busy={pending}>
        <div className={formStyles.field}>
          <label className={formStyles.label} htmlFor={emailId}>
            Email address *
          </label>
          <input
            id={emailId}
            className={formStyles.input}
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={emailError ? "true" : undefined}
            aria-describedby={emailError ? errorId : undefined}
            required
          />
          {emailError ? (
            <p id={errorId} className={formStyles.errorText} role="alert">
              {emailError}
            </p>
          ) : null}
        </div>

        <div className={formStyles.field}>
          <label className={formStyles.checkRow} htmlFor={consentId}>
            <input
              id={consentId}
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
              aria-invalid={consentError ? "true" : undefined}
              aria-describedby={consentError ? errorId : undefined}
              required
            />
            <span>
              I consent to receive Meridian waitlist emails. I have read the{" "}
              <a href="/legal/privacy">privacy notice</a>.
            </span>
          </label>
          {consentError ? (
            <p id={errorId} className={formStyles.errorText} role="alert">
              {consentError}
            </p>
          ) : null}
        </div>

        <TurnstileWidget
          siteKey={siteKey}
          onToken={setToken}
          inputName={null}
          resetKey={resetKey}
        />
        {turnstileError ? (
          <p className={formStyles.errorText} role="alert">
            {turnstileError}
          </p>
        ) : null}

        <div className={formStyles.actions}>
          <button className="btn btnPrimary" type="submit" disabled={pending}>
            {pending ? "Sending…" : "Join the waitlist"}
          </button>
        </div>
        <p className={formStyles.hint}>
          Double opt-in. Unsubscribe in one click. No performance marketing, no third-party
          sharing.
        </p>
      </form>
    </div>
  );
}
