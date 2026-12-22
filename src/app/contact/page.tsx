import type { Metadata } from "next";

import { Section } from "@/components/Section";
import { mailto, site } from "@/lib/site";
import p from "@/styles/pages.module.css";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Project enquiries, store support, Meridian questions and press. Replies within two business days.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <>
      <header className={p.hero}>
        <div className={`container ${p.heroGrid}`}>
          <div>
            <p className={p.kicker}>CONTACT / PATRIOTRONIX</p>
            <h1 className={p.h1}>Tell us what has to work.</h1>
            <p className={p.lede}>
              One inbox for project enquiries, store support, Meridian questions and press. A
              useful first message is short: what the system does, what is failing, and when it
              needs to be fixed.
            </p>
            <div className={p.ctas}>
              <a href={mailto()} className="btn btnPrimary">
                Email {site.contactEmail}
              </a>
              <a href="#what-to-send" className="btn">
                What to include
              </a>
            </div>
          </div>

          <aside className={p.aside} aria-label="Contact routing">
            <span className={p.asideTitle}>CONTACT / ROUTING</span>
            <div className={p.facts}>
              <div className={p.fact}>
                <span className={p.factLabel}>Project</span>
                <a className={p.factLink} href={mailto("Project")}>
                  [Project] …
                </a>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Store support</span>
                <a className={p.factLink} href={mailto("Store")}>
                  [Store] …
                </a>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Meridian</span>
                <a className={p.factLink} href={mailto("Meridian")}>
                  [Meridian] …
                </a>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Press</span>
                <a className={p.factLink} href={mailto("Press")}>
                  [Press] …
                </a>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Reply</span>
                <span className={p.factValue}>Two business days</span>
              </div>
            </div>
            <p className={p.asideNote}>
              Each link starts an email with the reason in the subject line. No mail app? Write to{" "}
              <a href={mailto()}>{site.contactEmail}</a>.
            </p>
          </aside>
        </div>
      </header>

      <Section
        id="what-to-send"
        index="01"
        name="BY EMAIL"
        title="Email is the working route today."
        lede="The in-page contact form is still being connected to Meridian's endpoint, including the Turnstile check. Until that lands, this is the honest path — and it reaches the same inbox."
      >
        <div className={p.grid2}>
          <div className={p.panel}>
            <h3 className={p.panelTitle}>What to include</h3>
            <ul className={p.list}>
              <li>What the system does, in one paragraph.</li>
              <li>What is broken or missing, and what &ldquo;fixed&rdquo; looks like.</li>
              <li>Systems and people already involved.</li>
              <li>Deadline, budget band and any compliance constraints.</li>
            </ul>
            <p className={p.note}>
              Never send credentials or customer data in a first email. We will ask for what is
              needed, through a channel you choose.
            </p>
          </div>

          <div className={p.panel}>
            <h3 className={p.panelTitle}>Direct address</h3>
            <p className={p.panelText}>
              <a href={mailto()}>{site.contactEmail}</a>
            </p>
            <p className={p.panelText}>
              For store support, include the order number once the store opens. For Meridian
              questions, note that Meridian is not offered to customers and is not financial advice.
            </p>
            <p className={p.note}>
              Contact submissions will be stored by Meridian&apos;s edge Worker and kept for 24
              months once the form is live.
            </p>
          </div>
        </div>
      </Section>

      <Section
        index="02"
        name="NEXT"
        title="What happens after you send it."
        lede="No funnel, no discovery gauntlet. Three steps, and you can stop at any of them."
      >
        <div className={p.steps}>
          <div className={p.step}>
            <span className={p.stepNum}>01</span>
            <h3 className={p.stepTitle}>Reply</h3>
            <p className={p.stepText}>
              Within two business days, from a person who read the message. If it is not a fit, the
              reply says so.
            </p>
          </div>
          <div className={p.step}>
            <span className={p.stepNum}>02</span>
            <h3 className={p.stepTitle}>Scoping call</h3>
            <p className={p.stepText}>
              Thirty minutes, free. The goal is to decide whether there is a well-defined job, not
              to pitch one.
            </p>
          </div>
          <div className={p.step}>
            <span className={p.stepNum}>03</span>
            <h3 className={p.stepTitle}>Written scope</h3>
            <p className={p.stepText}>
              Assumptions, deliverables, exclusions and a price. Nothing starts before you have it
              in writing.
            </p>
          </div>
        </div>
      </Section>
    </>
  );
}
