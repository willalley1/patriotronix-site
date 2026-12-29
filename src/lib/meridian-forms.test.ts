import { describe, expect, it } from "vitest";

import {
  buildContactPayload,
  buildWaitlistPayload,
  contactResponseOutcome,
  contactReasonPrefix,
  isContactFormEnabled,
  isWaitlistEnabled,
  isValidEmail,
  submitContact,
  submitWaitlist,
  waitlistResponseOutcome,
  type ContactPayload,
  type WaitlistPayload,
} from "./meridian-forms";

const validWaitlist = {
  email: "  User@Example.COM ",
  consent: true,
  turnstileToken: "token-123",
  notes: "  Bench kit please  ",
};

const validContact = {
  email: "  Client@Example.COM ",
  name: "  Sam  ",
  reason: "project" as const,
  subject: "  Firmware rescue  ",
  message: "  The board resets under load and we need help finding why.  ",
  turnstileToken: "token-456",
};

describe("Meridian form flags", () => {
  it("keeps both forms off by default and accepts only the exact 'on' value", () => {
    for (const value of [undefined, "", "off", "true", "ON", "1"]) {
      expect(isWaitlistEnabled(value)).toBe(false);
      expect(isContactFormEnabled(value)).toBe(false);
    }
    expect(isWaitlistEnabled("on")).toBe(true);
    expect(isContactFormEnabled("on")).toBe(true);
  });
});

describe("email helper", () => {
  it("accepts ordinary addresses and rejects whitespace or missing parts", () => {
    expect(isValidEmail("a@b.co")).toBe(true);
    expect(isValidEmail("  user@example.com  ")).toBe(true);
    for (const value of ["", "a", "a@b", "a b@c.co", "@b.co", "a@.co"]) {
      expect(isValidEmail(value)).toBe(false);
    }
  });
});

describe("buildWaitlistPayload", () => {
  it("builds the strict Meridian payload and normalizes email, notes and optional omission", () => {
    const built = buildWaitlistPayload(validWaitlist);
    expect(built).toEqual({
      ok: true,
      payload: {
        email: "user@example.com",
        consent: true,
        turnstile_token: "token-123",
        notes: "Bench kit please",
      },
    });
    const withoutNotes = buildWaitlistPayload({ ...validWaitlist, notes: "   " });
    expect(withoutNotes.ok && "notes" in withoutNotes.payload).toBe(false);
  });

  it("returns an inline error for every invalid field", () => {
    const cases = [
      [{ ...validWaitlist, email: "  " }, "email"],
      [{ ...validWaitlist, email: "not-an-email" }, "email"],
      [{ ...validWaitlist, consent: false }, "consent"],
      [{ ...validWaitlist, notes: "x".repeat(1001) }, "notes"],
      [{ ...validWaitlist, turnstileToken: " " }, "turnstile"],
      [{ ...validWaitlist, turnstileToken: "x".repeat(2049) }, "turnstile"],
    ] as const;
    for (const [input, field] of cases) {
      const built = buildWaitlistPayload(input);
      expect(built.ok).toBe(false);
      if (!built.ok) expect(built.field).toBe(field);
    }
  });
});

describe("buildContactPayload", () => {
  it("adds the reason prefix, trims fields and omits an empty optional name", () => {
    const built = buildContactPayload(validContact);
    expect(built).toEqual({
      ok: true,
      payload: {
        email: "client@example.com",
        name: "Sam",
        subject: "[Project] Firmware rescue",
        message: "The board resets under load and we need help finding why.",
        turnstile_token: "token-456",
      },
    });
    const noName = buildContactPayload({ ...validContact, name: "   " });
    expect(noName.ok && "name" in noName.payload).toBe(false);
    expect(contactReasonPrefix("store")).toBe("[Store support]");
  });

  it("returns an inline error for every invalid field", () => {
    const cases = [
      [{ ...validContact, email: "" }, "email"],
      [{ ...validContact, email: "bad" }, "email"],
      [{ ...validContact, reason: "other" as "project" }, "reason"],
      [{ ...validContact, name: "x".repeat(121) }, "name"],
      [{ ...validContact, subject: "x".repeat(191) }, "subject"],
      [{ ...validContact, message: "short" }, "message"],
      [{ ...validContact, message: "x".repeat(4001) }, "message"],
      [{ ...validContact, turnstileToken: "" }, "turnstile"],
      [{ ...validContact, turnstileToken: "x".repeat(2049) }, "turnstile"],
    ] as const;
    for (const [input, field] of cases) {
      const built = buildContactPayload(input);
      expect(built.ok).toBe(false);
      if (!built.ok) expect(built.field).toBe(field);
    }
  });
});

describe("Worker response outcomes", () => {
  it("maps every waitlist status to a friendly message and field", () => {
    expect(waitlistResponseOutcome(200)).toMatchObject({ kind: "success" });
    expect(waitlistResponseOutcome(202)).toMatchObject({ kind: "success" });
    expect(waitlistResponseOutcome(400)).toMatchObject({ kind: "error", field: "email" });
    expect(waitlistResponseOutcome(403)).toMatchObject({ kind: "error", field: "turnstile" });
    expect(waitlistResponseOutcome(429)).toMatchObject({ kind: "error", field: "form" });
    expect(waitlistResponseOutcome(503)).toMatchObject({ kind: "error", field: "form" });
    expect(waitlistResponseOutcome(500)).toMatchObject({ kind: "error", field: "form" });
    expect(waitlistResponseOutcome(0)).toMatchObject({ kind: "error", field: "form" });
  });

  it("maps every contact status to a friendly message and field", () => {
    expect(contactResponseOutcome(200)).toMatchObject({ kind: "success" });
    expect(contactResponseOutcome(400)).toMatchObject({ kind: "error", field: "form" });
    expect(contactResponseOutcome(403)).toMatchObject({ kind: "error", field: "turnstile" });
    expect(contactResponseOutcome(429)).toMatchObject({ kind: "error", field: "form" });
    expect(contactResponseOutcome(503)).toMatchObject({ kind: "error", field: "form" });
    expect(contactResponseOutcome(500).text).toContain("contact@patriotronix.com");
  });
});

describe("submit helpers", () => {
  const waitlistPayload: WaitlistPayload = {
    email: "user@example.com",
    consent: true,
    turnstile_token: "token-123",
  };
  const contactPayload: ContactPayload = {
    email: "client@example.com",
    subject: "[Project] Help",
    message: "A long enough message.",
    turnstile_token: "token-456",
  };

  it("posts the exact JSON payload to Meridian's endpoints and maps status", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), init });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;

    const waitlist = await submitWaitlist("https://edge.example.com/", waitlistPayload, fakeFetch);
    expect(waitlist.kind).toBe("success");
    expect(calls[0]?.url).toBe("https://edge.example.com/api/waitlist");
    expect(calls[0]?.init?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.init?.body))).toEqual(waitlistPayload);

    const contact = await submitContact("https://edge.example.com", contactPayload, fakeFetch);
    expect(contact.kind).toBe("success");
    expect(calls[1]?.url).toBe("https://edge.example.com/api/contact");
    expect(JSON.parse(String(calls[1]?.init?.body))).toEqual(contactPayload);
  });

  it("returns friendly errors for network failures and Worker error statuses", async () => {
    const failing = (async () => {
      throw new Error("offline");
    }) as typeof fetch;
    expect((await submitWaitlist("https://edge.example.com", waitlistPayload, failing)).kind).toBe(
      "error",
    );
    const contactError = await submitContact("https://edge.example.com", contactPayload, failing);
    expect(contactError.kind).toBe("error");
    expect(contactError.text).toContain("contact@patriotronix.com");

    const rateLimited = (async () => new Response("", { status: 429 })) as typeof fetch;
    expect((await submitWaitlist("https://edge.example.com", waitlistPayload, rateLimited)).text).toContain(
      "Too many requests",
    );
    const turnstile = (async () => new Response("", { status: 403 })) as typeof fetch;
    expect((await submitContact("https://edge.example.com", contactPayload, turnstile)).field).toBe(
      "turnstile",
    );
  });
});
