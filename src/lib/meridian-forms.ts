import { site } from "./site";

export function isWaitlistEnabled(
  value = process.env.NEXT_PUBLIC_WAITLIST_ENABLED,
): boolean {
  return value === "on";
}

export function isContactFormEnabled(
  value = process.env.NEXT_PUBLIC_CONTACT_FORM_ENABLED,
): boolean {
  return value === "on";
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  const email = value.trim();
  return email.length >= 3 && email.length <= 254 && !/\s/.test(email) && EMAIL_PATTERN.test(email);
}

export type WaitlistPayload = {
  email: string;
  consent: true;
  turnstile_token: string;
  notes?: string;
};

export type WaitlistInput = {
  email: string;
  consent: boolean;
  turnstileToken: string;
  notes?: string;
};

export type ValidationFailure = {
  ok: false;
  field:
    | "email"
    | "consent"
    | "notes"
    | "turnstile"
    | "name"
    | "subject"
    | "message"
    | "reason";
  message: string;
};

export type ValidationResult<T> = { ok: true; payload: T } | ValidationFailure;

/** Strict payload for Meridian's POST /api/waitlist (unknown fields rejected there). */
export function buildWaitlistPayload(input: WaitlistInput): ValidationResult<WaitlistPayload> {
  const email = input.email.trim().toLowerCase();
  if (!email) {
    return { ok: false, field: "email", message: "Enter your email address." };
  }
  if (!isValidEmail(email)) {
    return { ok: false, field: "email", message: "Enter a valid email address." };
  }
  if (input.consent !== true) {
    return {
      ok: false,
      field: "consent",
      message: "Tick the consent box to join the waitlist.",
    };
  }
  const notes = input.notes?.trim() ?? "";
  if (notes.length > 1000) {
    return { ok: false, field: "notes", message: "Notes must be 1000 characters or fewer." };
  }
  const token = input.turnstileToken.trim();
  if (!token) {
    return {
      ok: false,
      field: "turnstile",
      message: "Complete the verification check and try again.",
    };
  }
  if (token.length > 2048) {
    return { ok: false, field: "turnstile", message: "Verification token is too long." };
  }
  const payload: WaitlistPayload = {
    email,
    consent: true,
    turnstile_token: token,
  };
  if (notes) {
    payload.notes = notes;
  }
  return { ok: true, payload };
}

export type ContactReason = "project" | "store" | "meridian" | "press";

export const CONTACT_REASONS: ReadonlyArray<{
  value: ContactReason;
  label: string;
  prefix: string;
}> = [
  { value: "project", label: "Project enquiry", prefix: "[Project]" },
  { value: "store", label: "Store support", prefix: "[Store support]" },
  { value: "meridian", label: "Meridian", prefix: "[Meridian]" },
  { value: "press", label: "Press", prefix: "[Press]" },
];

export function contactReasonPrefix(reason: ContactReason): string {
  return CONTACT_REASONS.find((item) => item.value === reason)?.prefix ?? "[Project]";
}

export type ContactPayload = {
  email: string;
  name?: string;
  subject?: string;
  message: string;
  turnstile_token: string;
};

export type ContactInput = {
  email: string;
  name?: string;
  reason: ContactReason;
  subject?: string;
  message: string;
  turnstileToken: string;
};

/** Strict payload for Meridian's POST /api/contact. Subject carries the reason prefix. */
export function buildContactPayload(input: ContactInput): ValidationResult<ContactPayload> {
  const email = input.email.trim().toLowerCase();
  if (!email) {
    return { ok: false, field: "email", message: "Enter your email address." };
  }
  if (!isValidEmail(email)) {
    return { ok: false, field: "email", message: "Enter a valid email address." };
  }
  if (!CONTACT_REASONS.some((item) => item.value === input.reason)) {
    return { ok: false, field: "reason", message: "Choose a reason for the message." };
  }
  const name = input.name?.trim() ?? "";
  if (name.length > 120) {
    return { ok: false, field: "name", message: "Name must be 120 characters or fewer." };
  }
  const subjectText = input.subject?.trim() ?? "";
  const subject = `${contactReasonPrefix(input.reason)}${subjectText ? ` ${subjectText}` : ""}`;
  if (subject.length > 200) {
    return {
      ok: false,
      field: "subject",
      message: "Keep the subject to 180 characters or fewer so the reason prefix fits.",
    };
  }
  const message = input.message.trim();
  if (message.length < 10) {
    return {
      ok: false,
      field: "message",
      message: "Write a message of at least 10 characters.",
    };
  }
  if (message.length > 4000) {
    return { ok: false, field: "message", message: "Message must be 4000 characters or fewer." };
  }
  const token = input.turnstileToken.trim();
  if (!token) {
    return {
      ok: false,
      field: "turnstile",
      message: "Complete the verification check and try again.",
    };
  }
  if (token.length > 2048) {
    return { ok: false, field: "turnstile", message: "Verification token is too long." };
  }
  const payload: ContactPayload = {
    email,
    subject,
    message,
    turnstile_token: token,
  };
  if (name) {
    payload.name = name;
  }
  return { ok: true, payload };
}

export type FormOutcome = {
  kind: "success" | "error";
  text: string;
  field?: "email" | "message" | "form" | "turnstile";
};

export function waitlistResponseOutcome(status: number): FormOutcome {
  if (status >= 200 && status < 300) {
    return {
      kind: "success",
      text: "If that address is valid, check your inbox to confirm your signup. The confirmation link is valid for 7 days.",
    };
  }
  if (status === 429) {
    return {
      kind: "error",
      text: "Too many requests. Please try again later.",
      field: "form",
    };
  }
  if (status === 403) {
    return {
      kind: "error",
      text: "Verification failed. Refresh the page and try again.",
      field: "turnstile",
    };
  }
  if (status === 400) {
    return {
      kind: "error",
      text: "Enter a valid email address and tick the consent box, then try again.",
      field: "email",
    };
  }
  if (status === 503) {
    return {
      kind: "error",
      text: "Email confirmation is not available right now. Please try again later.",
      field: "form",
    };
  }
  return {
    kind: "error",
    text: "The waitlist could not be reached. Check your connection and try again.",
    field: "form",
  };
}

export function contactResponseOutcome(status: number): FormOutcome {
  if (status >= 200 && status < 300) {
    return {
      kind: "success",
      text: "Thank you. Your message was sent. We reply within two business days.",
    };
  }
  if (status === 429) {
    return {
      kind: "error",
      text: "Too many requests. Please try again later.",
      field: "form",
    };
  }
  if (status === 403) {
    return {
      kind: "error",
      text: "Verification failed. Refresh the page and try again.",
      field: "turnstile",
    };
  }
  if (status === 400) {
    return {
      kind: "error",
      text: "Check the email, message length and verification, then try again.",
      field: "form",
    };
  }
  return {
    kind: "error",
    text: `The contact form is not available right now. Email ${site.mailboxes.contact} instead.`,
    field: "form",
  };
}

async function postJson(
  url: string,
  payload: unknown,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 15000,
): Promise<{ status: number } | { network: true }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    return { status: response.status };
  } catch {
    return { network: true };
  } finally {
    clearTimeout(timer);
  }
}

export async function submitWaitlist(
  apiOrigin: string,
  payload: WaitlistPayload,
  fetchImpl: typeof fetch = fetch,
): Promise<FormOutcome> {
  const result = await postJson(
    `${apiOrigin.replace(/\/$/, "")}${site.meridianApi.waitlist}`,
    payload,
    fetchImpl,
  );
  if ("network" in result) {
    return waitlistResponseOutcome(0);
  }
  return waitlistResponseOutcome(result.status);
}

export async function submitContact(
  apiOrigin: string,
  payload: ContactPayload,
  fetchImpl: typeof fetch = fetch,
): Promise<FormOutcome> {
  const result = await postJson(
    `${apiOrigin.replace(/\/$/, "")}${site.meridianApi.contact}`,
    payload,
    fetchImpl,
  );
  if ("network" in result) {
    return {
      kind: "error",
      text: `The contact form could not be reached. Check your connection or email ${site.mailboxes.contact}.`,
      field: "form",
    };
  }
  return contactResponseOutcome(result.status);
}
