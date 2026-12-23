import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { escapeXml } from "./lib/svg-utils.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const RINGS = [
  {
    radius: 78,
    duration: 20,
    color: "#06B6D4",
    reverse: false,
    items: [
      { label: "TS", name: "TypeScript", angle: 0, chip: "#3B82F6" },
      { label: "React", name: "React", angle: 120, chip: "#06B6D4" },
      { label: "Gemini", name: "Google Gemini", angle: 240, chip: "#7C3AED" },
    ],
  },
  {
    radius: 128,
    duration: 30,
    color: "#7C3AED",
    reverse: true,
    items: [
      { label: "Next.js", name: "Next.js", angle: 20, chip: "#3B82F6" },
      { label: "Node.js", name: "Node.js", angle: 110, chip: "#06B6D4" },
      { label: "Express", name: "Express", angle: 200, chip: "#7C3AED" },
      { label: "MongoDB", name: "MongoDB", angle: 290, chip: "#EC4899" },
    ],
  },
  {
    radius: 176,
    duration: 42,
    color: "#EC4899",
    reverse: false,
    items: [
      { label: "Postgres", name: "PostgreSQL", angle: 0, chip: "#3B82F6" },
      { label: "Python", name: "Python", angle: 72, chip: "#7C3AED" },
      { label: "Redis", name: "Redis", angle: 144, chip: "#EC4899" },
      { label: "Docker", name: "Docker", angle: 216, chip: "#06B6D4" },
      { label: "Git", name: "Git", angle: 288, chip: "#3B82F6" },
    ],
  },
];

function buildCoreSvg(state, theme) {
  const isDark = theme === "dark";
  const bg = isDark ? "#070B18" : "#F8FAFC";
  const cardBg = isDark ? "#0F172A" : "#FFFFFF";
  const border = isDark ? "#1E2D52" : "#CBD5E1";
  const text = isDark ? "#E6EDF3" : "#0F172A";
  const muted = isDark ? "#94A3B8" : "#475569";
  const accent = isDark ? state.accent : (state.accent === "#06B6D4" ? "#0891B2" : state.accent);
  const W = 900;
  const H = 396;
  const cx = 450;
  const cy = 208;

  const orbitRingsXml = RINGS.map((ring, rIdx) => {
    const spinClass = ring.reverse ? `spinRev${rIdx}` : `spinFwd${rIdx}`;
    const counterClass = ring.reverse ? `spinFwd${rIdx}` : `spinRev${rIdx}`;

    const nodes = ring.items
      .map((item) => {
        const rad = (item.angle * Math.PI) / 180;
        const x = (cx + Math.cos(rad) * ring.radius).toFixed(1);
        const y = (cy + Math.sin(rad) * ring.radius).toFixed(1);
        const chipW = Math.max(52, item.label.length * 8 + 18);
        const halfW = (chipW / 2).toFixed(1);
        return `<g transform="translate(${x} ${y})">
        <g class="${counterClass}">
          <rect x="-${halfW}" y="-12" width="${chipW}" height="24" rx="12" fill="${cardBg}" stroke="${item.chip}" stroke-width="1.4" />
          <text x="0" y="4" text-anchor="middle" class="chip" fill="${isDark ? "#F8FAFC" : "#0F172A"}">${escapeXml(item.label)}</text>
        </g>
      </g>`;
      })
      .join("\n      ");

    return `<circle cx="${cx}" cy="${cy}" r="${ring.radius}" fill="none" stroke="${ring.color}" stroke-opacity="${isDark ? "0.28" : "0.36"}" stroke-width="1.2" stroke-dasharray="5 7" />
    <g class="${spinClass}">
      ${nodes}
    </g>`;
  }).join("\n    ");

  const ringKeyframes = RINGS.map(
    (ring, idx) => `
    .spinFwd${idx} { transform-box: view-box; transform-origin: ${cx}px ${cy}px; animation: fwd ${ring.duration}s linear infinite; }
    .spinRev${idx} { transform-box: view-box; transform-origin: ${cx}px ${cy}px; animation: rev ${ring.duration}s linear infinite; }`
  ).join("");

  // Note: nested counter-rotation needs local origin 0 0
  const fixedRingCss = RINGS.map(
    (ring, idx) => `
    .spinFwd${idx} { transform-origin: ${cx}px ${cy}px; animation: fwd ${ring.duration}s linear infinite; }
    .spinRev${idx} { transform-origin: ${cx}px ${cy}px; animation: rev ${ring.duration}s linear infinite; }
    .spinFwd${idx} .spinRev${idx}, .spinRev${idx} .spinFwd${idx} { transform-origin: 0px 0px; }`
  ).join("");

  void ringKeyframes;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Level 02 The Core: TypeScript, React, Next.js, Node.js, Express, MongoDB, PostgreSQL, Python, Google Gemini, Redis, Docker, and Git orbiting an AI core">
  <defs>
    <radialGradient id="coreAura" cx="50%" cy="52%" r="38%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="${isDark ? "0.36" : "0.20"}" />
      <stop offset="45%" stop-color="#7C3AED" stop-opacity="${isDark ? "0.14" : "0.08"}" />
      <stop offset="100%" stop-color="${bg}" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="coreRing" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#3B82F6" />
      <stop offset="35%" stop-color="#06B6D4" />
      <stop offset="70%" stop-color="#7C3AED" />
      <stop offset="100%" stop-color="#EC4899" />
    </linearGradient>
    <clipPath id="coreClip"><rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="16" /></clipPath>
  </defs>
  <style>
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace; }
    .hdr { font-size: 11.5px; font-weight: 700; fill: ${muted}; letter-spacing: 0.9px; }
    .coreTxt { font-size: 13px; font-weight: 800; fill: #FFFFFF; letter-spacing: 1px; }
    .coreSub { font-size: 9px; font-weight: 600; fill: #E2E8F0; letter-spacing: 0.8px; }
    .chip { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10.5px; font-weight: 700; }
    .sideLabel { font-size: 10px; font-weight: 700; fill: ${muted}; letter-spacing: 0.6px; }
    .sideVal { font-size: 11.5px; font-weight: 700; fill: ${text}; }
    .pulse { animation: pulse 2.8s ease-in-out infinite; transform-origin: ${cx}px ${cy}px; }
    @keyframes pulse { 0%, 100% { transform: scale(1); opacity: 0.92; } 50% { transform: scale(1.08); opacity: 1; } }
    @keyframes fwd { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes rev { from { transform: rotate(360deg); } to { transform: rotate(0deg); } }
    ${fixedRingCss}
    @media (prefers-reduced-motion: reduce) {
      .pulse, .spinFwd0, .spinRev0, .spinFwd1, .spinRev1, .spinFwd2, .spinRev2 { animation: none; }
    }
  </style>
  <g clip-path="url(#coreClip)">
    <rect x="0" y="0" width="${W}" height="${H}" fill="${bg}" />
    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#coreAura)" />
    <rect x="0" y="0" width="${W}" height="3" fill="url(#coreRing)" />

    <text x="26" y="30" class="mono hdr">LEVEL 02 // THE CORE — ORBITING TECH STACK</text>
    <text x="${W - 26}" y="30" text-anchor="end" class="mono hdr">3 ORBITS · 12 NODES</text>

    <!-- Corner telemetry callouts -->
    <text x="26" y="106" class="mono sideLabel">INNER RING</text>
    <text x="26" y="124" class="mono sideVal">TS · React · Gemini</text>
    <text x="26" y="160" class="mono sideLabel">MID RING</text>
    <text x="26" y="178" class="mono sideVal">Next · Node · Express</text>
    <text x="26" y="194" class="mono sideVal">MongoDB</text>
    <text x="${W - 26}" y="106" text-anchor="end" class="mono sideLabel">OUTER RING</text>
    <text x="${W - 26}" y="124" text-anchor="end" class="mono sideVal">Postgres · Python</text>
    <text x="${W - 26}" y="140" text-anchor="end" class="mono sideVal">Redis · Docker · Git</text>
    <text x="${W - 26}" y="330" text-anchor="end" class="mono sideLabel">CORE MOOD</text>
    <text x="${W - 26}" y="348" text-anchor="end" class="mono sideVal" fill="${accent}">${escapeXml(state.label)}</text>

    ${orbitRingsXml}

    <!-- Pulsing central AI core -->
    <circle cx="${cx}" cy="${cy}" r="42" fill="${accent}" fill-opacity="0.16" class="pulse" />
    <circle cx="${cx}" cy="${cy}" r="34" fill="#0F172A" stroke="url(#coreRing)" stroke-width="2.5" />
    <text x="${cx}" y="${cy - 1}" text-anchor="middle" class="mono coreTxt">SEJAL</text>
    <text x="${cx}" y="${cy + 13}" text-anchor="middle" class="mono coreSub">AI CORE</text>
  </g>
  <rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="16" fill="none" stroke="${border}" stroke-width="1.5" />
</svg>
`;
}

function main() {
  const state = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "universe-state.json"), "utf8"));
  fs.writeFileSync(path.join(ROOT, "assets", "sejal-core-dark.svg"), buildCoreSvg(state, "dark"), "utf8");
  fs.writeFileSync(path.join(ROOT, "assets", "sejal-core-light.svg"), buildCoreSvg(state, "light"), "utf8");
  console.log("Generated Level 2 core SVGs.");
}

main();
