"use client";

import { useEffect, useRef, useState } from "react";

import {
  isPublicRecordEnabled,
  preLiveHeadline,
  PUBLIC_RECORD_DISCLAIMER,
  PUBLIC_RECORD_POLL_MS,
  unavailablePublicRecord,
  type PublicRecordPayload,
} from "@/lib/meridian";
import { site } from "@/lib/site";

import styles from "./PublicRecordPanel.module.css";

type PublicRecordPanelProps = {
  enabled?: boolean;
  liveDate?: string | null;
};

function isPayload(value: unknown): value is PublicRecordPayload {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const state = (value as { state?: unknown }).state;
  return state === "pre_live" || state === "live" || state === "unavailable";
}

export default function PublicRecordPanel({
  enabled = isPublicRecordEnabled(),
  liveDate = site.meridian.liveTrackRecordBegins,
}: PublicRecordPanelProps) {
  const [payload, setPayload] = useState<PublicRecordPayload | null>(null);
  const panelRef = useRef<HTMLElement>(null);
  const visibleRef = useRef(true);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    let stopped = false;
    let timer: number | undefined;
    let controller: AbortController | null = null;

    const clearTimer = (): void => {
      if (timer !== undefined) {
        window.clearTimeout(timer);
        timer = undefined;
      }
    };

    const load = async (): Promise<void> => {
      controller?.abort();
      controller = new AbortController();
      try {
        const response = await fetch("/api/public-record", {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) {
          throw new Error("Public record request failed.");
        }
        const data: unknown = await response.json();
        if (!isPayload(data)) {
          throw new Error("Public record response was not valid.");
        }
        if (!stopped) {
          setPayload(data);
        }
      } catch {
        if (!stopped && !controller?.signal.aborted) {
          setPayload(unavailablePublicRecord());
        }
      }
    };

    const schedule = (): void => {
      clearTimer();
      if (stopped || document.hidden || !visibleRef.current) {
        return;
      }
      timer = window.setTimeout(() => {
        void load().then(schedule);
      }, PUBLIC_RECORD_POLL_MS);
    };

    void load().then(schedule);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined" && panelRef.current) {
      observer = new IntersectionObserver(
        (entries) => {
          const visible = entries.some((entry) => entry.isIntersecting);
          visibleRef.current = visible;
          if (visible && !document.hidden) {
            void load().then(schedule);
          } else {
            clearTimer();
          }
        },
        { threshold: 0.05 },
      );
      observer.observe(panelRef.current);
    }

    const onVisibility = (): void => {
      if (document.hidden) {
        clearTimer();
      } else if (visibleRef.current) {
        void load().then(schedule);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      stopped = true;
      clearTimer();
      controller?.abort();
      observer?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled]);

  if (!enabled) {
    return null;
  }

  const state = payload?.state ?? "loading";
  const disclaimer =
    payload?.disclaimer && payload.disclaimer.trim()
      ? payload.disclaimer
      : PUBLIC_RECORD_DISCLAIMER;
  const label =
    state === "pre_live"
      ? "PRE-LAUNCH"
      : state === "live"
        ? "LIVE · DELAYED ≥ 30 MIN"
        : state === "unavailable"
          ? "UNAVAILABLE"
          : "CHECKING";

  return (
    <section
      ref={panelRef}
      className={styles.panel}
      role="status"
      aria-live="polite"
      aria-label="Meridian public record"
      data-state={state}
    >
      <div className={styles.head}>
        <span className={styles.kicker}>PUBLIC RECORD / MERIDIAN</span>
        <span className={styles.status} data-state={state}>
          {label}
        </span>
      </div>

      {payload === null ? (
        <p className={styles.body}>Checking the public record…</p>
      ) : payload.state === "pre_live" ? (
        <p className={styles.headline}>{preLiveHeadline(liveDate)}</p>
      ) : payload.state === "live" ? (
        <div>
          {payload.fields.length > 0 ? (
            <dl className={styles.fields}>
              {payload.fields.map((field) => (
                <div key={field.label} className={styles.field}>
                  <dt>{field.label}</dt>
                  <dd>{field.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          <p className={styles.body}>
            These are the fields Meridian published. Figures, when present, are shown exactly as
            returned — never recalculated, summed or rounded here.
          </p>
        </div>
      ) : (
        <div>
          <p className={styles.headline}>Record feed unavailable.</p>
          <p className={styles.body}>
            The public record could not be read just now. No placeholder or cached trading number
            is shown in its place.
          </p>
        </div>
      )}

      <p className={styles.disclaimer}>{disclaimer}</p>
    </section>
  );
}
