import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = "image/png";

/**
 * Default Open Graph / Twitter share image. Colours mirror the generated
 * Meridian token values in src/app/meridian-tokens.css; update both together
 * if the upstream tokens change.
 */
export function renderOgImage(): ImageResponse {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "#07100d",
          color: "#dce7e1",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            backgroundImage:
              "radial-gradient(circle at 1px 1px, #15271f 1px, transparent 1.6px)",
            backgroundSize: "28px 28px",
          }}
        />
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 22,
            letterSpacing: 4,
            color: "#b8743a",
          }}
        >
          <span>PATRIOTRONIX</span>
          <span>SYSTEMS · SILICON · SOFTWARE</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 22, maxWidth: 1000 }}>
          <div
            style={{
              display: "flex",
              width: 72,
              height: 4,
              background: "#e3ad4c",
            }}
          />
          <div
            style={{
              display: "flex",
              fontSize: 70,
              fontWeight: 700,
              lineHeight: 1.06,
              letterSpacing: -0.5,
            }}
          >
            We build the systems, then sell the parts.
          </div>
          <div style={{ display: "flex", fontSize: 26, color: "#80938a", lineHeight: 1.4 }}>
            Meridian trading systems · in-house electronics store · software engineering
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            paddingTop: 22,
            borderTop: "1px solid #1e362d",
            fontSize: 20,
            color: "#80938a",
            letterSpacing: 2,
          }}
        >
          <span>MERIDIAN · STORE · SOFTWARE</span>
          <span style={{ color: "#e3ad4c" }}>patriotronix.com</span>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
