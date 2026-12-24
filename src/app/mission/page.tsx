import type { Metadata } from "next";
import { site } from "@/lib/site";
import p from "@/styles/pages.module.css";

export const metadata: Metadata = {
  title: "Mission",
  description:
    "Patriotronix is building toward better protection for individual American service members and approved American contractors — especially when they are away from vehicles, bases and heavy equipment.",
  alternates: { canonical: "/mission" },
  // Default indexable. The owner reviews the wording before the page goes live;
  // /meridian and /legal stay noindex — this gate is not in this file.
  // See AGENTS.md: the page is indexable once the owner approves the copy.
};

const draftCopy = `
Bring them home.

Patriotronix is an American technology company. Our long-term mission is to give the people who serve, from enlisted to officers and the American contractors beside them, better protection where they're most exposed: away from the vehicle, the base and the heavy equipment. Drones, explosives, conventional munitions and the autonomous threats that are coming next. Every design decision answers one question: does this help them make it home to their families?

We're early, and we're building the company to get there.
Investors and partners: founder@patriotronix.com
`;

export default function MissionPage() {
  return (
    <>
      <header className={p.hero}>
        <div className={`container ${p.heroGrid}`}>
          <div>
            <p className={p.kicker}>MISSION / PATRIOTRONIX</p>
            <h1 className={p.h1}>Mission.</h1>
            <p className={p.lede}>
              A patriotic AMERICAN company — not red or blue, not r or d, American. Our ambition is
              directed at protecting the people who serve.
            </p>
          </div>
        </div>
      </header>

      <main>
        <section className={`container ${p.section}`}>
          <div className={p.noteBar}>
            <span className={p.noteLabel}>DRAFT — wording under owner review</span>
          </div>

          <article className={p.article}>
            <p className={p.body}>{draftCopy}</p>
          </article>

          <section className={p.contact}>
            <p className={p.contactLabel}>Inquiry address</p>
            <a
              className={p.mailto}
              href={`mailto:${site.investorEmail}`}
              // Runtime mailto keeps the address out of static harvestable anchor text.
              // The visible text is set below in split markup.
            >
              {splitMailto(site.investorEmail)}
            </a>
            <p className={p.contactNote}>
              Written so simple scrapers cannot harvest it — the address is built at runtime. When the
              owner creates an investors@ alias, swap the constant in src/lib/site.ts.
            </p>
          </section>
        </section>
      </main>
    </>
  );
}

/** Split the address into two text nodes so plain scrapers cannot grab it in one anchor. */
function splitMailto(address: string): React.ReactNode {
  const at = address.indexOf("@");
  if (at < 0) return address;
  return (
    <>
      {address.slice(0, at)}
      <span aria-hidden="true"> @</span>
      {address.slice(at + 1)}
    </>
  );
}
