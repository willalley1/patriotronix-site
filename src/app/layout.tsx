import type { Metadata } from "next";
import { Chakra_Petch, IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";

import { Analytics } from "@/components/Analytics";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import MobileCaptureBar from "@/components/MobileCaptureBar";
import { isWaitlistEnabled } from "@/lib/meridian-forms";
import { site } from "@/lib/site";

import "./globals.css";

const display = Chakra_Petch({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display-face",
  display: "swap",
});

const body = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-body-face",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono-face",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(`https://${site.domain}`),
  title: {
    default: "Patriotronix — systems, silicon, software",
    template: "%s · Patriotronix",
  },
  description: site.positioning,
  applicationName: site.name,
  openGraph: {
    type: "website",
    siteName: site.name,
    title: "Patriotronix — systems, silicon, software",
    description: site.positioning,
    url: `https://${site.domain}`,
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Patriotronix — systems, silicon, software",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Patriotronix — systems, silicon, software",
    description: site.positioning,
    images: ["/twitter-image"],
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const waitlistEnabled = isWaitlistEnabled();
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `https://${site.domain}/#organization`,
    name: site.name,
    url: `https://${site.domain}`,
    description: site.positioning,
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "general enquiries",
      email: site.mailboxes.contact,
    },
  };
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${display.variable} ${body.variable} ${mono.variable}`}
    >
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <Header waitlistEnabled={waitlistEnabled} />
        <main id="main">{children}</main>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationJsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <Footer />
        <MobileCaptureBar enabled={waitlistEnabled} />
        <Analytics />
      </body>
    </html>
  );
}
