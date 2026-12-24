import Link from "next/link";

import { JsonLd } from "@/components/JsonLd";
import { Section } from "@/components/Section";
import { pages } from "@/lib/pages";
import { servicePath, services, type ServiceKey } from "@/lib/services";
import { site } from "@/lib/site";
import p from "@/styles/pages.module.css";

import styles from "./ServicePage.module.css";

/** One service under /software. Copy comes from services.ts, head tags from pages.ts. */
export function ServicePage({ service: key }: { service: ServiceKey }) {
  const page = pages[key];
  const service = services[key];
  const origin = `https://${site.domain}`;
  const url = `${origin}${page.path}`;

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        "@id": `${url}#service`,
        name: page.title,
        description: page.description,
        url,
        provider: {
          "@type": "Organization",
          "@id": `${origin}/#organization`,
          name: site.name,
          url: `${origin}/`,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${origin}/` },
          { "@type": "ListItem", position: 2, name: "Software", item: `${origin}/software` },
          { "@type": "ListItem", position: 3, name: service.name, item: url },
        ],
      },
    ],
  };

  return (
    <>
      <JsonLd data={structuredData} />

      <header className={p.hero}>
        <div className={`container ${p.heroGrid}`}>
          <div>
            <nav className={styles.crumbs} aria-label="Breadcrumb">
              <ol>
                <li>
                  <Link href="/">Home</Link>
                </li>
                <li>
                  <Link href="/software">Software</Link>
                </li>
                <li aria-current="page">{service.name}</li>
              </ol>
            </nav>
            <h1 className={p.h1}>{page.heading}</h1>
            <p className={p.lede}>{service.lede}</p>
            <div className={p.ctas}>
              <Link href="/contact" className="btn btnPrimary">
                Start a project
              </Link>
              <a href="#scope" className="btn">
                What the scope settles
              </a>
            </div>
          </div>

          <aside className={p.aside} aria-label="How this work starts">
            <span className={p.asideTitle}>ENGAGEMENT / START</span>
            <div className={p.facts}>
              <div className={p.fact}>
                <span className={p.factLabel}>Typical length</span>
                <span className={p.factValue}>{service.timescale}</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Scoping call</span>
                <span className={p.factValue}>30 min · free</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>First deliverable</span>
                <span className={p.factValue}>Written scope</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Reply</span>
                <span className={p.factValue}>Two business days</span>
              </div>
            </div>
            <p className={styles.outcome}>What you get: {service.outcome}</p>
          </aside>
        </div>
      </header>

      <Section index="01" name="COVERS" title="What this work covers.">
        <div className={p.grid2}>
          {service.covers.map((item) => (
            <article key={item.title} className={p.card}>
              <h3 className={p.cardTitle}>{item.title}</h3>
              <p className={p.cardText}>{item.text}</p>
            </article>
          ))}
        </div>
      </Section>

      <Section
        id="scope"
        index="02"
        name="SCOPE"
        title="Questions the written scope settles."
        lede="These are cheap to answer on paper and expensive to discover in production. Nothing is built until they have answers."
      >
        <div className={p.grid2}>
          {service.decisions.map((item) => (
            <article key={item.title} className={p.card}>
              <h3 className={p.cardTitle}>{item.title}</h3>
              <p className={p.cardText}>{item.text}</p>
            </article>
          ))}
        </div>
      </Section>

      {service.example ? (
        <Section index="03" name="WORK" title="An example of the approach.">
          <article className={p.card}>
            <span className={p.cardTag}>{service.example.tag}</span>
            <h3 className={p.cardTitle}>{service.example.title}</h3>
            <p className={p.cardText}>{service.example.text}</p>
            {service.example.href ? (
              <Link href={service.example.href} className={styles.link}>
                Read about Meridian
              </Link>
            ) : null}
          </article>
        </Section>
      ) : null}

      <Section
        index={service.example ? "04" : "03"}
        name="CONTACT"
        title="What to put in the first message."
      >
        <div className={p.panel}>
          <ul className={p.list}>
            {service.send.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <div className={p.ctaRow}>
            <Link href="/software" className={styles.link}>
              How projects run and are paid for
            </Link>
            <Link href="/contact" className="btn btnPrimary">
              Start a project
            </Link>
          </div>
        </div>
      </Section>

      <Section index={service.example ? "05" : "04"} name="RELATED" title="Work that often sits next to it.">
        <div className={p.grid3}>
          {service.related.map((related) => (
            <article key={related} className={p.card}>
              <h3 className={p.cardTitle}>
                <Link href={servicePath(related)} className={p.cardLink}>
                  {services[related].name}
                </Link>
              </h3>
              <p className={p.cardText}>{services[related].outcome}</p>
            </article>
          ))}
        </div>
      </Section>
    </>
  );
}
