import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { escapeXml } from "./lib/svg-utils.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function buildShutdownSvg(state, theme) {
  const isDark = theme === "dark";
  const bg0 = isDark ? "#050814" : "#F8FAFC";
  const bg1 = isDark ? "#0B1228" : "#EEF2FF";
  const border = isDark ? "#1E2D52" : "#CBD5E1";
  const title = isDark ? "#F8FAFC" : "#0F172A";
  const muted = isDark ? "#94A3B8" : "#475569";
  const accent = isDark ? state.accent : (state.accent === "#06B6D4" ? "#0891B2" : state.accent);
  const W = 900;
  const H = 152;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Level 09 Shutdown: session complete, open to collaborate">
  <defs>
    <linearGradient id="sdBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bg0}" />
      <stop offset="100%" stop-color="${bg1}" />
    </linearGradient>
    <linearGradient id="sdEdge" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#EC4899" />
      <stop offset="38%" stop-color="#7C3AED" />
      <stop offset="72%" stop-color="#06B6D4" />
      <stop offset="100%" stop-color="#3B82F6" />
    </linearGradient>
    <clipPath id="sdClip"><rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="14" /></clipPath>
  </defs>
  <style>
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .sans { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; }
    .hdr { font-size: 11px; font-weight: 700; fill: ${muted}; letter-spacing: 1px; }
    .big { font-size: 28px; font-weight: 900; fill: ${title}; letter-spacing: 1.4px; }
    .sub { font-size: 13.5px; fill: ${muted}; }
    .pwr { animation: dim 3.6s ease-in-out infinite; transform-origin: 70px 80px; }
    .fadeLine { animation: powerBar 4.5s ease-in-out infinite; transform-origin: center center; }
    .caret { animation: blink 1s step-end infinite; }
    @keyframes dim { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(0.92); opacity: 0.4; } }
    @keyframes powerBar { 0%, 100% { transform: scaleX(1); opacity: 0.9; } 50% { transform: scaleX(0.35); opacity: 0.35; } }
    @keyframes blink { 50% { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .pwr, .fadeLine, .caret { animation: none; } }
  </style>
  <g clip-path="url(#sdClip)">
    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#sdBg)" />
    <rect x="0" y="${H - 4}" width="${W}" height="4" fill="url(#sdEdge)" class="fadeLine" />

    <!-- Standby power emblem -->
    <g class="pwr">
      <circle cx="70" cy="80" r="30" fill="${accent}" fill-opacity="0.12" stroke="url(#sdEdge)" stroke-width="2" />
      <path d="M 59 69 A 15 15 0 1 0 81 69" fill="none" stroke="${accent}" stroke-width="2.6" stroke-linecap="round" />
      <line x1="70" y1="59" x2="70" y2="76" stroke="${accent}" stroke-width="2.6" stroke-linecap="round" />
    </g>

    <text x="122" y="48" class="mono hdr">LEVEL 09 // SEJAL.EXE :: STANDBY</text>
    <text x="122" y="84" class="sans big">SESSION COMPLETE</text>
    <text x="122" y="112" class="sans sub">Have a real product or AI workflow in mind? Let&#39;s build it together.</text>
    <text x="${W - 30}" y="48" text-anchor="end" class="mono hdr">STATE: ${escapeXml(state.label)}</text>
    <rect x="${W - 44}" y="98" width="9" height="14" rx="1.5" fill="${accent}" class="caret" />
  </g>
  <rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="14" fill="none" stroke="${border}" stroke-width="1.5" />
</svg>
`;
}

function main() {
  const state = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "universe-state.json"), "utf8"));
  fs.writeFileSync(path.join(ROOT, "assets", "sejal-shutdown-dark.svg"), buildShutdownSvg(state, "dark"), "utf8");
  fs.writeFileSync(path.join(ROOT, "assets", "sejal-shutdown-light.svg"), buildShutdownSvg(state, "light"), "utf8");
  console.log("Generated Level 9 shutdown SVGs.");
}

main();
