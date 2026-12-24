import type { Metadata } from "next";
import Link from "next/link";

import WaitlistConfirmTracker from "@/components/WaitlistConfirmTracker";
import { isWaitlistEnabled } from "@/lib/meridian-forms";
import p from "@/styles/pages.module.css";

export const metadata: Metadata = {
  title: "Waitlist",
  description: "Confirm or manage a Meridian waitlist signup.",
  robots: { index: false, follow: false },
};

const states: Record<string, { title: string; text: string }> = {
  confirmed: {
    title: "You’re on the list.",
    text: "Your address is confirmed. You will get a launch notice when Meridian opens, and occasional build notes until then. Unsubscribe from any email.",
  },
  unsubscribed: {
    title: "You’ve been unsubscribed.",
    text: "That address will not receive anything further. If this was a mistake, you can sign up again when the waitlist opens.",
  },
  invalid_token: {
    title: "That link is not valid.",
    text: "The token did not match a signup, or it has already been replaced by a newer link. Try the most recent email.",
  },
  expired_token: {
    title: "That link has expired.",
    text: "Confirmation and unsubscribe links expire after 7 days. Sign up again to get a fresh link when the waitlist is open.",
  },
  missing_token: {
    title: "This link is missing its token.",
    text: "Confirmation and unsubscribe links carry a token in the URL. Use the link from the email exactly as sent.",
  },
};

export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const waitlistEnabled = isWaitlistEnabled();
  const known = status ? states[status] : undefined;
  const state = waitlistEnabled
    ? (known ?? {
        title: "Check your inbox.",
        text: "Meridian uses double opt-in: the address is not on the list until the link in the confirmation email is opened.",
      })
    : {
        title: "The waitlist is not collecting addresses yet.",
        text: "Meridian's signup route, cross-origin access and confirmation email are still being connected. This page is ready for Meridian's confirm and unsubscribe links once the waitlist opens.",
      };

  return (
    <div className={p.hero}>
      {status === "confirmed" && waitlistEnabled ? (
        <WaitlistConfirmTracker active />
      ) : null}
      <div className={`container ${p.heroGrid}`}>
        <div>
          <p className={p.kicker}>MERIDIAN / WAITLIST</p>
          <h1 className={p.h1}>{state.title}</h1>
          <p className={p.lede}>{state.text}</p>
          <div className={p.ctas}>
            <Link href="/meridian" className="btn btnPrimary">
              Back to Meridian
            </Link>
            <Link href="/legal/privacy" className="btn">
              Privacy notice
            </Link>
          </div>
        </div>

        <aside className={p.aside} aria-label="Waitlist status">
          <span className={p.asideTitle}>WAITLIST / STATUS</span>
          <div className={p.facts}>
            <div className={p.fact}>
              <span className={p.factLabel}>Signup</span>
              <span className={p.factValue}>{waitlistEnabled ? "Open" : "Opens soon"}</span>
            </div>
            <div className={p.fact}>
              <span className={p.factLabel}>Opt-in</span>
              <span className={p.factValue}>Double</span>
            </div>
            <div className={p.fact}>
              <span className={p.factLabel}>Frequency</span>
              <span className={p.factValue}>Launch + build notes</span>
            </div>
            <div className={p.fact}>
              <span className={p.factLabel}>Link life</span>
              <span className={p.factValue}>7 days</span>
            </div>
          </div>
          <p className={p.asideNote}>
            {waitlistEnabled
              ? "Meridian stores waitlist signups and confirmation tokens. This site keeps no waitlist data."
              : "The waitlist is not collecting addresses yet, so this page has nothing to confirm. It is the landing page Meridian's confirm and unsubscribe links will redirect to."}
          </p>
        </aside>
      </div>
    </div>
  );
}
