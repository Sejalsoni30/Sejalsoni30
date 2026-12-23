import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const STAGES = [
  { key: "IDEA", sub: "scope", color: "#3B82F6", x: 110 },
  { key: "PROMPT", sub: "gemini", color: "#06B6D4", x: 280 },
  { key: "CODE", sub: "ts/mern", color: "#7C3AED", x: 450 },
  { key: "TEST", sub: "verify", color: "#EC4899", x: 620 },
  { key: "SHIP", sub: "deploy", color: "#38BDF8", x: 790 },
];

function buildPipelineSvg(theme) {
  const isDark = theme === "dark";
  const bg = isDark ? "#080D1C" : "#FFFFFF";
  const nodeBg = isDark ? "#0F172A" : "#F8FAFC";
  const border = isDark ? "#1E2D52" : "#CBD5E1";
  const track = isDark ? "#1E293B" : "#CBD5E1";
  const text = isDark ? "#F8FAFC" : "#0F172A";
  const muted = isDark ? "#94A3B8" : "#475569";
  const W = 900;
  const H = 160;
  const cy = 92;

  const nodesXml = STAGES.map((s, i) => {
    const startPct = i * 20;
    const peakPct = startPct + 8;
    const fadePct = startPct + 20;
    return `<g>
      <circle cx="${s.x}" cy="${cy}" r="28" fill="${s.color}" fill-opacity="0.16" class="lit${i}" />
      <circle cx="${s.x}" cy="${cy}" r="21" fill="${nodeBg}" stroke="${s.color}" stroke-width="2.2" />
      <text x="${s.x}" y="${cy + 4}" text-anchor="middle" class="mono step" fill="${text}">${s.key}</text>
      <text x="${s.x}" y="${cy + 41}" text-anchor="middle" class="mono sub">${s.sub}</text>
    </g><!-- lit ${startPct}-${peakPct}-${fadePct} -->`;
  }).join("\n    ");

  const litCss = STAGES.map((_, i) => {
    const a = i * 20;
    const b = a + 7;
    const c = a + 18;
    return `.lit${i} { animation: lit${i} 5s ease-in-out infinite; }
    @keyframes lit${i} { 0%, ${a}% { opacity: 0.12; } ${b}% { opacity: 1; } ${c}%, 100% { opacity: 0.12; } }`;
  }).join("\n    ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Level 04 Build Pipeline: Idea, Prompt, Code, Test, Ship">
  <defs>
    <linearGradient id="pipeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#3B82F6" />
      <stop offset="28%" stop-color="#06B6D4" />
      <stop offset="56%" stop-color="#7C3AED" />
      <stop offset="82%" stop-color="#EC4899" />
      <stop offset="100%" stop-color="#38BDF8" />
    </linearGradient>
    <clipPath id="plClip"><rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="14" /></clipPath>
  </defs>
  <style>
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .hdr { font-size: 11.5px; font-weight: 700; fill: ${muted}; letter-spacing: 0.9px; }
    .step { font-size: 9.5px; font-weight: 800; letter-spacing: 0.5px; }
    .sub { font-size: 10px; fill: ${muted}; }
    .packet { animation: travel 5s linear infinite; }
    @keyframes travel {
      0% { transform: translateX(110px); opacity: 0; }
      6% { opacity: 1; }
      94% { opacity: 1; }
      100% { transform: translateX(790px); opacity: 0; }
    }
    ${litCss}
    @media (prefers-reduced-motion: reduce) {
      .packet, .lit0, .lit1, .lit2, .lit3, .lit4 { animation: none; }
      .packet { display: none; }
    }
  </style>
  <g clip-path="url(#plClip)">
    <rect x="0" y="0" width="${W}" height="${H}" fill="${bg}" />
    <rect x="0" y="0" width="${W}" height="3" fill="url(#pipeGrad)" />
    <text x="26" y="30" class="mono hdr">LEVEL 04 // BUILD PIPELINE — IDEA TO PRODUCTION</text>
    <text x="${W - 26}" y="30" text-anchor="end" class="mono hdr">CONTINUOUS LOOP</text>

    <!-- Connector track -->
    <line x1="110" y1="${cy}" x2="790" y2="${cy}" stroke="${track}" stroke-width="4" stroke-linecap="round" />
    <line x1="110" y1="${cy}" x2="790" y2="${cy}" stroke="url(#pipeGrad)" stroke-width="2" stroke-dasharray="8 8" stroke-linecap="round" />

    <!-- Traveling glowing packet -->
    <g class="packet">
      <circle cx="0" cy="${cy}" r="11" fill="#06B6D4" fill-opacity="0.32" />
      <circle cx="0" cy="${cy}" r="5.5" fill="#EC4899" stroke="#FFFFFF" stroke-width="1.5" />
    </g>

    ${nodesXml}
  </g>
  <rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="14" fill="none" stroke="${border}" stroke-width="1.5" />
</svg>
`;
}

function main() {
  fs.writeFileSync(path.join(ROOT, "assets", "sejal-pipeline-dark.svg"), buildPipelineSvg("dark"), "utf8");
  fs.writeFileSync(path.join(ROOT, "assets", "sejal-pipeline-light.svg"), buildPipelineSvg("light"), "utf8");
  console.log("Generated Level 4 build pipeline SVGs.");
}

main();
