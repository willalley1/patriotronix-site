"use client";

import { useId, useState } from "react";

import formStyles from "./MeridianForm.module.css";
import TurnstileWidget from "./store/TurnstileWidget";
import { trackEvent } from "@/lib/analytics-client";
import {
  buildContactPayload,
  CONTACT_REASONS,
  submitContact,
  type ContactReason,
} from "@/lib/meridian-forms";

type ContactFormProps = {
  apiOrigin: string;
  siteKey?: string;
};

type FieldError = { field: string; message: string } | null;

const INITIAL_REASON: ContactReason = "project";

export default function ContactForm({ apiOrigin, siteKey = "" }: ContactFormProps) {
  const idPrefix = useId();
  const reasonId = `${idPrefix}-reason`;
  const nameId = `${idPrefix}-name`;
  const emailId = `${idPrefix}-email`;
  const subjectId = `${idPrefix}-subject`;
  const messageId = `${idPrefix}-message`;
  const errorId = `${idPrefix}-error`;
  const honeypotId = `${idPrefix}-website`;

  const [reason, setReason] = useState<ContactReason>(INITIAL_REASON);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [token, setToken] = useState("");
  const [resetKey, setResetKey] = useState(0);
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<FieldError>(null);

  function resetForAnother(): void {
    setReason(INITIAL_REASON);
    setName("");
    setEmail("");
    setSubject("");
    setMessage("");
    setToken("");
    setError(null);
    setSuccess(null);
    setResetKey((value) => value + 1);
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (pending) {
      return;
    }
    setError(null);
    if (honeypot.trim() !== "") {
      setSuccess("Thank you. Your message was sent. We reply within two business days.");
      return;
    }
    const built = buildContactPayload({
      email,
      name,
      reason,
      subject,
      message,
      turnstileToken: token,
    });
    if (!built.ok) {
      setError({ field: built.field, message: built.message });
      return;
    }
    setPending(true);
    const outcome = await submitContact(apiOrigin, built.payload);
    setPending(false);
    if (outcome.kind === "success") {
      setSuccess(outcome.text);
      trackEvent("contact_submit");
      return;
    }
    setError({ field: outcome.field ?? "form", message: outcome.text });
    setResetKey((value) => value + 1);
  }

  if (success) {
    return (
      <div className={formStyles.successBox} role="status">
        <p>{success}</p>
        <p className={formStyles.hint}>
          A copy of what you sent is not stored on this site. If the matter is urgent, email is
          the fastest route.
        </p>
        <div className={formStyles.actions}>
          <button type="button" className="btn" onClick={resetForAnother}>
            Send another message
          </button>
        </div>
      </div>
    );
  }

  const errorFor = (field: string): string | null =>
    error?.field === field ? error.message : null;
  const emailError = errorFor("email");
  const nameError = errorFor("name");
  const subjectError = errorFor("subject");
  const messageError = errorFor("message");
  const reasonError = errorFor("reason");
  const turnstileError = errorFor("turnstile");
  const formError =
    error && !["email", "name", "subject", "message", "reason", "turnstile"].includes(error.field)
      ? error.message
      : null;

  return (
    <form className={formStyles.form} onSubmit={onSubmit} noValidate aria-busy={pending}>
      <div className={formStyles.honeypot} aria-hidden="true">
        <label htmlFor={honeypotId}>Leave this field empty</label>
        <input
          id={honeypotId}
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(event) => setHoneypot(event.target.value)}
        />
      </div>

      {formError ? (
        <p className={formStyles.errorBox} role="alert">
          {formError}
        </p>
      ) : null}

      <div className={formStyles.grid}>
        <div className={formStyles.field}>
          <label className={formStyles.label} htmlFor={reasonId}>
            Reason *
          </label>
          <select
            id={reasonId}
            className={formStyles.select}
            value={reason}
            onChange={(event) => setReason(event.target.value as ContactReason)}
            aria-invalid={reasonError ? "true" : undefined}
            required
          >
            {CONTACT_REASONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {reasonError ? (
            <p id={errorId} className={formStyles.errorText} role="alert">
              {reasonError}
            </p>
          ) : null}
        </div>

        <div className={formStyles.field}>
          <label className={formStyles.label} htmlFor={nameId}>
            Name (optional)
          </label>
          <input
            id={nameId}
            className={formStyles.input}
            type="text"
            autoComplete="name"
            maxLength={120}
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={nameError ? "true" : undefined}
          />
          {nameError ? (
            <p id={errorId} className={formStyles.errorText} role="alert">
              {nameError}
            </p>
          ) : null}
        </div>
      </div>

      <div className={formStyles.field}>
        <label className={formStyles.label} htmlFor={emailId}>
          Email address *
        </label>
        <input
          id={emailId}
          className={formStyles.input}
          type="email"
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
        <label className={formStyles.label} htmlFor={subjectId}>
          Subject (optional)
        </label>
        <input
          id={subjectId}
          className={formStyles.input}
          type="text"
          maxLength={180}
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          aria-invalid={subjectError ? "true" : undefined}
        />
        <p className={formStyles.hint}>The reason prefix is added automatically.</p>
        {subjectError ? (
          <p id={errorId} className={formStyles.errorText} role="alert">
            {subjectError}
          </p>
        ) : null}
      </div>

      <div className={formStyles.field}>
        <label className={formStyles.label} htmlFor={messageId}>
          Message *
        </label>
        <textarea
          id={messageId}
          className={formStyles.textarea}
          rows={7}
          maxLength={4000}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          aria-invalid={messageError ? "true" : undefined}
          aria-describedby={`${messageId}-hint${messageError ? ` ${errorId}` : ""}`}
          required
        />
        <p id={`${messageId}-hint`} className={formStyles.hint}>
          What the system does, what is failing or missing, and when it needs to work. 10–4000
          characters. Never include credentials or customer data.
        </p>
        {messageError ? (
          <p id={errorId} className={formStyles.errorText} role="alert">
            {messageError}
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
          {pending ? "Sending…" : "Send message"}
        </button>
        <p className={formStyles.hint}>Replies within two business days.</p>
      </div>
      <p className={formStyles.hint}>
        This form posts to Meridian&apos;s edge Worker, which stores the inquiry for up to 24
        months. Read the <a href="/legal/privacy">privacy notice draft</a>.
      </p>
    </form>
  );
}
