/**
 * Draws the 1200x630 link-preview image for every page in src/lib/pages.ts into
 * public/og/. The PNGs are committed: static files are served by the ASSETS
 * binding, so previews cost no Worker CPU and the image renderer stays out of
 * the Worker bundle.
 *
 *   npm run og:build     (Node 22.18+; downloads two fonts from Google Fonts)
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { ImageResponse } from "next/og.js";
import { createElement as h } from "react";

import { pages } from "../src/lib/pages.ts";

const root = new URL("../", import.meta.url);
const outDir = new URL("public/og/", root);

const tokens = await readFile(new URL("src/app/meridian-tokens.css", root), "utf8");
function color(name) {
  const value = tokens.match(new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6});`))?.[1];
  if (!value) throw new Error(`No --color-${name} in meridian-tokens.css`);
  return value;
}

async function font(name, weight) {
  const family = name.replaceAll(" ", "+");
  const css = await fetch(`https://fonts.googleapis.com/css2?family=${family}:wght@${weight}`);
  if (!css.ok) throw new Error(`Google Fonts answered ${css.status} for ${name}`);
  const url = (await css.text()).match(/url\((https:[^)]+\.ttf)\)/)?.[1];
  if (!url) throw new Error(`No TTF for ${name}`);
  const file = await fetch(url);
  if (!file.ok) throw new Error(`Font download answered ${file.status} for ${name}`);
  return { name, weight, style: "normal", data: await file.arrayBuffer() };
}

const fonts = await Promise.all([font("Chakra Petch", 600), font("JetBrains Mono", 500)]);

const gold = color("gold");
// The hexagonal pad from src/components/Mark.tsx, with its three traces run out to the edges.
const artwork = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" fill="none">
  <g stroke="${color("copper-dim")}" stroke-width="3">
    <path d="M960 195V0M1090 390l110 64M830 390 590 529v101"/>
  </g>
  <g transform="translate(780 135) scale(15)" stroke="${gold}" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 1.9 21 7.1v9.8l-9 5.2-9-5.2V7.1z" stroke-width=".5"/>
    <path d="M12 7.1 16.4 9.7v5.2L12 17.5l-4.4-2.6V9.7z" stroke-width=".4" opacity=".55"/>
    <circle cx="12" cy="12.3" r="1.3" fill="${gold}" stroke="none"/>
    <path d="M12 1.9V6.9M16.4 9.7l4.2-2.4M7.6 9.7 3.4 7.3M12 17.5v4.6" stroke-width=".45"/>
  </g>
</svg>`;

function card(page) {
  const mono = { fontFamily: "JetBrains Mono", fontSize: 24, letterSpacing: 3 };
  return h(
    "div",
    {
      style: {
        display: "flex",
        width: "100%",
        height: "100%",
        background: color("substrate"),
        color: color("silk"),
      },
    },
    h("img", {
      src: `data:image/svg+xml;base64,${Buffer.from(artwork).toString("base64")}`,
      width: 1200,
      height: 630,
      style: { position: "absolute", top: 0, left: 0 },
    }),
    h(
      "div",
      {
        style: {
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: 780,
          height: "100%",
          padding: "64px 0 64px 72px",
        },
      },
      h("div", { style: { ...mono, color: gold } }, page.kicker),
      h(
        "div",
        { style: { fontFamily: "Chakra Petch", fontSize: 72, lineHeight: 1.08 } },
        page.heading,
      ),
      h("div", { style: { ...mono, color: color("chip-sub") } }, "patriotronix.com"),
    ),
  );
}

await mkdir(outDir, { recursive: true });
await Promise.all(
  Object.values(pages).map(async (page) => {
    const image = new ImageResponse(card(page), { width: 1200, height: 630, fonts });
    const file = new URL(page.image, outDir);
    await writeFile(file, Buffer.from(await image.arrayBuffer()));
    console.log(fileURLToPath(file));
  }),
);
