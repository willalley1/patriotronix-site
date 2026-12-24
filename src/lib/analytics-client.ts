"use client";

import {
  sanitizePath,
  type AnalyticsEventName,
  type AnalyticsInput,
} from "./analytics-shared";

const FIRST_TOUCH_KEY = "ptrx_first_touch";
const ENDPOINT = "/api/events";

type FirstTouch = Pick<AnalyticsInput, "referrerHost" | "utm_source" | "utm_medium" | "utm_campaign">;

function readFirstTouch(): FirstTouch {
  if (typeof window === "undefined") {
    return {};
  }
  try {
    const existing = window.sessionStorage.getItem(FIRST_TOUCH_KEY);
    if (existing) {
      const parsed = JSON.parse(existing) as FirstTouch;
      return parsed && typeof parsed === "object" ? parsed : {};
    }
  } catch {
    // Session storage can be blocked; fall back to the current page.
  }

  const params = new URLSearchParams(window.location.search);
  const value: FirstTouch = {
    referrerHost: document.referrer ? new URL(document.referrer).hostname : "",
    utm_source: params.get("utm_source") ?? "",
    utm_medium: params.get("utm_medium") ?? "",
    utm_campaign: params.get("utm_campaign") ?? "",
  };
  try {
    window.sessionStorage.setItem(FIRST_TOUCH_KEY, JSON.stringify(value));
  } catch {
    // Not fatal: the event still uses the current values.
  }
  return value;
}

export function trackEvent(name: AnalyticsEventName, pathOverride?: string): void {
  if (typeof window === "undefined") {
    return;
  }
  const firstTouch = readFirstTouch();
  const payload = JSON.stringify({
    name,
    path: sanitizePath(pathOverride ?? window.location.pathname),
    ...firstTouch,
  });

  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: "application/json" });
      navigator.sendBeacon(ENDPOINT, blob);
      return;
    }
  } catch {
    // Fall through to fetch.
  }

  void fetch(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: payload,
    keepalive: true,
  }).catch(() => undefined);
}
