"use client";

import Script from "next/script";
import { useEffect, useState } from "react";
import { metricoolHashForHost } from "@/lib/blog-metricool";

type TrackerWindow = Window & { beTracker?: { t(options: { hash: string }): void } };

/** Mount once for each published blog page; never for admin, preview, or store pages. */
export function BlogMetricool() {
  const [hash, setHash] = useState<string | null>(null);
  useEffect(() => {
    setHash(metricoolHashForHost(window.location.hostname, process.env.NEXT_PUBLIC_METRICOOL_HASH));
  }, []);
  if (!hash) return null;

  return (
    <Script
      id="metricool-blog-tracker"
      src="https://tracker.metricool.com/resources/be.js"
      strategy="afterInteractive"
      onReady={() => {
        // Recheck even if the script was already loaded on a prior navigation.
        if (!metricoolHashForHost(window.location.hostname, hash)) return;
        (window as TrackerWindow).beTracker?.t({ hash });
      }}
    />
  );
}
