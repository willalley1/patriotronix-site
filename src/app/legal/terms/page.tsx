import type { Metadata } from "next";
import Link from "next/link";

import LegalDocument from "@/components/legal/LegalDocument";
import { legalRobots } from "@/lib/indexing";

export const metadata: Metadata = {
  title: "Website terms (draft)",
  description:
    "Draft website terms of use for patriotronix.com: acceptable use, intellectual property, disclaimers, liability and governing law.",
  alternates: { canonical: "/legal/terms" },
  robots: legalRobots(),
};

export default function TermsDraftPage() {
  return (
    <LegalDocument
      title="Website terms"
      summary="The rules for using this website, including acceptable use, intellectual property, disclaimers and the limits of liability."
      current="/legal/terms"
    >
      <p>
        <strong>DRAFT — PENDING COUNSEL.</strong> These terms govern use of patriotronix.com and
        its subpages. By using the site you agree to these terms. If you buy a product, the{" "}
        <Link href="/legal/store">store terms</Link> also apply. If you do not agree, do not use the
        site.
      </p>

      <h2>1. Operator</h2>
      <p>
        The site is operated by Will Alley, doing business as Patriotronix,{" "}
        3441 Price Ave, Cincinnati, OH 45205, US, organized under the laws of{" "}
        Ohio, United States. References to &ldquo;Patriotronix&rdquo;,
        &ldquo;we&rdquo;, &ldquo;us&rdquo; and &ldquo;our&rdquo; mean that entity.
      </p>

      <h2>2. Acceptable use</h2>
      <ul>
        <li>Do not break the law, infringe rights, or use the site to harass or deceive anyone.</li>
        <li>
          Do not probe, scan or attack the site, bypass admin or Cloudflare Access controls,
          scrape at a volume that degrades service, or submit malicious code.
        </li>
        <li>
          Do not submit false information, spam, or content you do not have the right to send.
        </li>
        <li>
          We may suspend access or remove content to protect the site, its users or third parties.
        </li>
      </ul>

      <h2>3. Information on the site</h2>
      <p>
        Product listings, prices, stock counts, datasheets and technical notes come from records
        entered by the operator or supplied by manufacturers and suppliers. We aim to keep them
        accurate but do not warrant that every description, specification or availability statement
        is complete or error-free. Product specifications and compatibility notes are for general
        information and do not replace the manufacturer&apos;s datasheet or your own testing.
      </p>
      <p>
        Meridian content is technical and pre-launch. It is not financial, investment, legal or tax
        advice, and it is not an offer or solicitation to trade. Read the{" "}
        <Link href="/legal/meridian">Meridian disclosure</Link>.
      </p>
      <p>
        Placeholder copy and example cards are visibly labelled. They describe intended shapes or
        pending review items, not verified client engagements or results.
      </p>

      <h2>4. Intellectual property</h2>
      <p>
        The site design, text, graphics, source code and the Patriotronix and Meridian names and
        marks are owned by or licensed to Patriotronix, except third-party marks, product names,
        images and datasheets, which remain the property of their owners.{" "}
        <strong>[TO CONFIRM: trademark status and any registered marks.]</strong> You may view and
        share links to the site for personal or internal business use. You may not copy, republish
        or use site content commercially without written permission, except for product datasheets
        used for the purpose they were supplied.
      </p>

      <h2>5. Third-party services and links</h2>
      <p>
        Payments are processed by Stripe, hosting and infrastructure by Cloudflare, and email by
        Resend. Those services are governed by their own terms and privacy policies. Links to
        third-party sites are provided for convenience; we do not control or endorse them.
      </p>

      <h2>6. Disclaimers</h2>
      <p>
        To the fullest extent permitted by law, the site is provided &ldquo;as is&rdquo; and
        &ldquo;as available&rdquo; without warranties of any kind, whether express or implied,
        including merchantability, fitness for a particular purpose, non-infringement, accuracy or
        uninterrupted availability. Some jurisdictions do not allow certain disclaimers, so parts of
        this section may not apply to you.{" "}
        <strong>[TO CONFIRM: jurisdiction-specific consumer rights wording.]</strong>
      </p>

      <h2>7. Limitation of liability</h2>
      <p>
        To the fullest extent permitted by law, Patriotronix and its officers, contractors and
        suppliers will not be liable for indirect, incidental, special, consequential or punitive
        damages, or for lost profits, revenue, data or goodwill, arising out of or relating to use
        of the site. Our total aggregate liability for claims relating to the site will not exceed{" "}
        <strong>[TO CONFIRM: liability cap, for example US$100 or fees paid in the prior 12
        months]</strong>. Nothing in these terms limits liability that cannot be limited by law,
        including liability for fraud or, where applicable, death or personal injury caused by
        negligence.
      </p>

      <h2>8. Indemnity</h2>
      <p>
        You agree to defend and indemnify Patriotronix from claims, losses and reasonable legal
        fees arising from your misuse of the site, your breach of these terms, or content you
        submit, except to the extent caused by our own negligence or wilful misconduct.{" "}
        <strong>[TO CONFIRM: enforceability and wording under governing law.]</strong>
      </p>

      <h2>9. Governing law and disputes</h2>
      <p>
        These terms are governed by the laws of Ohio, without regard
        to conflict-of-law rules. Courts located in Hamilton County, Ohio (small claims court permitted) will
        have exclusive jurisdiction, subject to any mandatory consumer protections in your place of
        residence. These terms do not require mandatory arbitration and do not include a class-action waiver.
      </p>

      <h2>10. Changes and contact</h2>
      <p>
        We may update these terms by posting a revised draft or effective version. Continued use
        after an update means you accept the revised terms. Questions can be sent to{" "}
        legal@patriotronix.com or the address on the{" "}
        <Link href="/contact">contact page</Link>. If any provision is held unenforceable, the
        remaining provisions stay in effect.
      </p>
    </LegalDocument>
  );
}
