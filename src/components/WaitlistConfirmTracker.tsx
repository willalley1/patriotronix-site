"use client";

import { useEffect } from "react";

import { trackEvent } from "@/lib/analytics-client";

export default function WaitlistConfirmTracker({ active }: { active: boolean }) {
  useEffect(() => {
    if (active) {
      trackEvent("waitlist_confirm", "/waitlist/confirm");
    }
  }, [active]);
  return null;
}
