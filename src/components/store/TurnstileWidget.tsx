"use client";

import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (
        element: HTMLElement,
        options: {
          sitekey: string;
          callback?: (token: string) => void;
          "error-callback"?: () => void;
          "expired-callback"?: () => void;
          theme?: "dark" | "light" | "auto";
        },
      ) => string;
      remove?: (widgetId: string) => void;
      reset?: (widgetId: string) => void;
    };
  }
}

type TurnstileWidgetProps = {
  siteKey?: string;
  /** Called with the token so client forms can read it from state. */
  onToken?: (token: string) => void;
  /** Hidden field name for server actions. Pass null for client-side fetch forms. */
  inputName?: string | null;
  /** Change this value to remount the widget and clear a spent token. */
  resetKey?: number;
  theme?: "dark" | "light" | "auto";
};

let scriptPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.resolve();
  }
  if (window.turnstile) {
    return Promise.resolve();
  }
  if (scriptPromise) {
    return scriptPromise;
  }
  scriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src*="challenges.cloudflare.com/turnstile"]',
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Turnstile failed to load")), {
        once: true,
      });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Turnstile failed to load"));
    document.head.appendChild(script);
  });
  return scriptPromise;
}

/**
 * Renders the Turnstile widget. For server actions it writes a hidden
 * `turnstile_token` field automatically; for client fetch forms pass
 * `inputName={null}` and handle `onToken`. With no site key it renders only
 * the empty field (or nothing), so the server check is skipped until configured.
 */
export default function TurnstileWidget({
  siteKey = "",
  onToken,
  inputName = "turnstile_token",
  resetKey = 0,
  theme = "dark",
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;
  const [token, setToken] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setToken("");
    onTokenRef.current?.("");
    setFailed(false);
    if (!siteKey || !containerRef.current) {
      return undefined;
    }
    let active = true;
    let widgetId: string | null = null;
    loadTurnstileScript()
      .then(() => {
        if (!active || !containerRef.current || !window.turnstile) {
          return;
        }
        widgetId = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme,
          callback: (value) => {
            setToken(value);
            setFailed(false);
            onTokenRef.current?.(value);
          },
          "error-callback": () => {
            setToken("");
            onTokenRef.current?.("");
            setFailed(true);
          },
          "expired-callback": () => {
            setToken("");
            onTokenRef.current?.("");
          },
        });
      })
      .catch(() => {
        if (active) {
          setFailed(true);
        }
      });
    return () => {
      active = false;
      if (widgetId && window.turnstile?.remove) {
        try {
          window.turnstile.remove(widgetId);
        } catch {
          // Widget already gone.
        }
      }
    };
  }, [siteKey, resetKey, theme]);

  return (
    <div>
      {inputName !== null ? (
        <input type="hidden" name={inputName} value={token} readOnly />
      ) : null}
      {siteKey ? (
        <>
          <div ref={containerRef} />
          {failed ? (
            <p role="alert" style={{ fontSize: "13px", color: "var(--color-lamp-red)" }}>
              Verification could not load. Refresh the page and try again.
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
