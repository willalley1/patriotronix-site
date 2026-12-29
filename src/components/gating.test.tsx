import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";

import ContactForm from "./ContactForm";
import MobileCaptureBar from "./MobileCaptureBar";
import PublicRecordPanel from "./PublicRecordPanel";
import { WaitlistCapture } from "./WaitlistCapture";

const originalWaitlist = process.env.NEXT_PUBLIC_WAITLIST_ENABLED;

afterEach(() => {
  if (originalWaitlist === undefined) {
    delete process.env.NEXT_PUBLIC_WAITLIST_ENABLED;
  } else {
    process.env.NEXT_PUBLIC_WAITLIST_ENABLED = originalWaitlist;
  }
});

describe("gated public-record panel", () => {
  it("renders nothing when its flag is off", () => {
    expect(renderToStaticMarkup(<PublicRecordPanel enabled={false} />)).toBe("");
  });

  it("renders a labelled checking state with the disclaimer when enabled", () => {
    const html = renderToStaticMarkup(<PublicRecordPanel enabled={true} liveDate={null} />);
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("Checking the public record");
    expect(html).toContain("delayed by at least 30 minutes");
    expect(html).not.toContain("<dl");
  });
});

describe("waitlist capture", () => {
  it("shows the honest closed state and no form when the flag is off", () => {
    delete process.env.NEXT_PUBLIC_WAITLIST_ENABLED;
    const html = renderToStaticMarkup(<WaitlistCapture />);
    expect(html).toContain("WAITLIST OPENS SOON");
    expect(html).toContain("Nothing is being collected yet.");
    expect(html).not.toContain("<form");
    expect(html).toContain('href="/legal/privacy"');
  });

  it("renders the form with consent and Turnstile slot when switched on", () => {
    process.env.NEXT_PUBLIC_WAITLIST_ENABLED = "on";
    const html = renderToStaticMarkup(<WaitlistCapture />);
    expect(html).toContain("<form");
    expect(html).toContain('type="email"');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain("Join the waitlist");
    expect(html).toContain('href="/legal/privacy"');
    expect(html).not.toContain("WAITLIST OPENS SOON");
  });
});

describe("contact form and mobile capture bar", () => {
  it("renders contact fields, honeypot, privacy link and submit button", () => {
    const html = renderToStaticMarkup(<ContactForm apiOrigin="https://meridian.example.com" />);
    expect(html).toContain("Send message");
    expect(html).toContain("Leave this field empty");
    expect(html).toContain("Email address");
    expect(html).toContain("Message");
    expect(html).toContain('href="/legal/privacy"');
  });

  it("renders the mobile capture bar only when enabled", () => {
    expect(renderToStaticMarkup(<MobileCaptureBar enabled={false} />)).toBe("");
    const html = renderToStaticMarkup(<MobileCaptureBar enabled={true} />);
    expect(html).toContain('role="region"');
    expect(html).toContain('href="https://patriotronix.com/#waitlist"');
    expect(html).toContain("Dismiss waitlist bar");
  });
});
