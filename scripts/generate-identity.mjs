import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { escapeXml } from "./lib/svg-utils.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function buildIdentitySvg(state, theme) {
  const isDark = theme === "dark";
  const bg = isDark ? "#080D1C" : "#FFFFFF";
  const barBg = isDark ? "#111A33" : "#F1F5F9";
  const border = isDark ? "#1E2D52" : "#CBD5E1";
  const text = isDark ? "#E6EDF3" : "#0F172A";
  const muted = isDark ? "#94A3B8" : "#475569";
  const accent = isDark ? state.accent : (state.accent === "#06B6D4" ? "#0891B2" : state.accent);
  const secondary = isDark ? state.secondary : (state.secondary === "#06B6D4" ? "#0891B2" : state.secondary);
  const green = isDark ? "#34D399" : "#059669";
  const W = 900;
  const H = 228;

  const rows = [
    ["NAME    ", "Sejal Soni", accent],
    ["ROLE    ", "AI & GenAI Builder  |  Full-Stack Developer", text],
    ["LOCATION", "Balaghat, Madhya Pradesh, India", text],
    ["DEGREE  ", "B.Tech in Computer Science and Engineering (Completed)", text],
    ["STACK   ", "TypeScript  ·  MERN  ·  Google Gemini", secondary],
    ["QUOTE   ", `"${state.quote}"`, isDark ? "#F472B6" : "#DB2777"],
  ];

  const rowNodes = rows
    .map(([key, val, col], idx) => {
      const y = 70 + idx * 24;
      const delay = (0.15 + idx * 0.28).toFixed(2);
      return `<g class="line" style="animation-delay:${delay}s">
      <text x="28" y="${y}" class="mono key">${escapeXml(key)}</text>
      <text x="116" y="${y}" class="mono sep">::</text>
      <text x="142" y="${y}" class="mono val" fill="${col}">${escapeXml(val)}</text>
    </g>`;
    })
    .join("\n    ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Level 01 Identity Scan: Sejal Soni, AI and GenAI Builder from Balaghat, India, B.Tech CS graduate">
  <defs>
    <linearGradient id="idEdge" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#3B82F6" />
      <stop offset="50%" stop-color="#7C3AED" />
      <stop offset="100%" stop-color="#EC4899" />
    </linearGradient>
    <clipPath id="idClip"><rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="14" /></clipPath>
  </defs>
  <style>
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace; }
    .tb { font-size: 11.5px; font-weight: 700; fill: ${muted}; letter-spacing: 0.6px; }
    .ok { font-size: 11px; font-weight: 700; fill: ${green}; }
    .key { font-size: 13px; font-weight: 700; fill: ${muted}; }
    .sep { font-size: 13px; fill: ${accent}; opacity: 0.7; }
    .val { font-size: 13.5px; font-weight: 600; }
    .line { opacity: 0; animation: reveal 0.45s ease-out forwards; }
    .scanner { animation: scanDown 4.6s linear infinite; }
    .caret { animation: blink 1s step-end infinite; }
    @keyframes reveal { from { opacity: 0; transform: translateX(-6px); } to { opacity: 1; transform: translateX(0); } }
    @keyframes scanDown { 0% { transform: translateY(34px); opacity: 0; } 12% { opacity: 0.5; } 88% { opacity: 0.5; } 100% { transform: translateY(224px); opacity: 0; } }
    @keyframes blink { 50% { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) {
      .line { opacity: 1; animation: none; }
      .scanner { display: none; }
      .caret { animation: none; }
    }
  </style>
  <g clip-path="url(#idClip)">
    <rect x="0" y="0" width="${W}" height="${H}" fill="${bg}" />
    <rect x="0" y="0" width="${W}" height="36" fill="${barBg}" />
    <rect x="0" y="0" width="${W}" height="3" fill="url(#idEdge)" />
    <circle cx="20" cy="19" r="4.5" fill="#EC4899" />
    <circle cx="36" cy="19" r="4.5" fill="#7C3AED" />
    <circle cx="52" cy="19" r="4.5" fill="#06B6D4" />
    <text x="72" y="23" class="mono tb">LEVEL 01 // IDENTITY SCAN — sejal@os:~$ whoami --verify</text>
    <text x="${W - 22}" y="23" text-anchor="end" class="mono ok">[VERIFIED]</text>

    ${rowNodes}

    <rect x="28" y="206" width="8" height="10" rx="1.5" fill="${accent}" class="caret" />
    <text x="44" y="215" class="mono tb">scan complete · ready to inspect THE CORE</text>
    <line x1="0" y1="0" x2="${W}" y2="0" stroke="${accent}" stroke-width="2" class="scanner" />
  </g>
  <rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="14" fill="none" stroke="${border}" stroke-width="1.5" />
</svg>
`;
}

function main() {
  const state = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "universe-state.json"), "utf8"));
  fs.writeFileSync(path.join(ROOT, "assets", "sejal-identity-dark.svg"), buildIdentitySvg(state, "dark"), "utf8");
  fs.writeFileSync(path.join(ROOT, "assets", "sejal-identity-light.svg"), buildIdentitySvg(state, "light"), "utf8");
  console.log("Generated Level 1 identity scan SVGs.");
}

main();
