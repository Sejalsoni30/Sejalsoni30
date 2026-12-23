import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { escapeXml } from "./lib/svg-utils.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const ROLES = [
  "AI & GenAI Builder",
  "Full-Stack TypeScript & MERN",
  "Shipping Practical AI Tools",
];

function buildHeroSvg(state, theme) {
  const isDark = theme === "dark";
  const bg0 = isDark ? "#050814" : "#F8FAFC";
  const bg1 = isDark ? "#0B1228" : "#EEF2FF";
  const panel = isDark ? "#0B1226" : "#FFFFFF";
  const border = isDark ? "#1E2D52" : "#CBD5E1";
  const gridCol = isDark ? "#3B82F6" : "#94A3B8";
  const gridOp = isDark ? "0.10" : "0.16";
  const titleFill = isDark ? "#F8FAFC" : "#0F172A";
  const muted = isDark ? "#94A3B8" : "#475569";
  const subText = isDark ? "#CBD5E1" : "#334155";
  const accent = isDark ? (state.accent || "#3B82F6") : (state.accent === "#06B6D4" ? "#0891B2" : (state.accent || "#2563EB"));
  const secondary = isDark ? (state.secondary || "#06B6D4") : (state.secondary === "#06B6D4" ? "#0891B2" : (state.secondary || "#7C3AED"));
  const isRare = Boolean(state.rare);

  const W = 900;
  const H = 290;

  // Deterministic lightweight star/particle field
  const particles = [
    [68, 52, 1.8, "#06B6D4", "0s"],
    [134, 218, 1.5, "#7C3AED", "0.8s"],
    [224, 46, 1.3, "#EC4899", "1.4s"],
    [712, 58, 1.7, "#3B82F6", "0.5s"],
    [788, 198, 1.9, "#EC4899", "1.9s"],
    [838, 86, 1.5, "#06B6D4", "1.1s"],
    [640, 232, 1.4, "#7C3AED", "2.1s"],
    [164, 118, 1.2, "#3B82F6", "0.3s"],
  ];

  const particleNodes = particles
    .map(
      ([cx, cy, r, fill, delay]) =>
        `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" class="twinkle" style="animation-delay:${delay}" />`
    )
    .join("\n      ");

  const statusTag = isRare ? "RARE SIGNAL" : "ONLINE";
  const statusColor = isRare ? "#EC4899" : accent;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="SEJAL.EXE booting: Sejal Soni, AI and GenAI Builder, mode ${escapeXml(state.label)}">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bg0}" />
      <stop offset="100%" stop-color="${bg1}" />
    </linearGradient>
    <linearGradient id="neonEdge" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#3B82F6" />
      <stop offset="36%" stop-color="#06B6D4" />
      <stop offset="70%" stop-color="#7C3AED" />
      <stop offset="100%" stop-color="#EC4899" />
    </linearGradient>
    <radialGradient id="coreGlow" cx="78%" cy="48%" r="36%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="${isDark ? "0.28" : "0.14"}" />
      <stop offset="55%" stop-color="${secondary}" stop-opacity="${isDark ? "0.10" : "0.05"}" />
      <stop offset="100%" stop-color="${bg0}" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="scanGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${secondary}" stop-opacity="0" />
      <stop offset="50%" stop-color="${secondary}" stop-opacity="${isDark ? "0.35" : "0.22"}" />
      <stop offset="100%" stop-color="${secondary}" stop-opacity="0" />
    </linearGradient>
    <pattern id="grid" width="36" height="36" patternUnits="userSpaceOnUse">
      <path d="M 36 0 L 0 0 0 36" fill="none" stroke="${gridCol}" stroke-opacity="${gridOp}" stroke-width="0.8" />
    </pattern>
    <clipPath id="vp">
      <rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="16" />
    </clipPath>
  </defs>

  <style>
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace; }
    .sans { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; }
    .name { font-size: 56px; font-weight: 900; letter-spacing: 3px; }
    .boot-meta { font-size: 11.5px; font-weight: 600; fill: ${muted}; letter-spacing: 0.9px; }
    .chip-txt { font-size: 10.5px; font-weight: 700; fill: ${statusColor}; letter-spacing: 0.8px; }
    .role { font-size: 20px; font-weight: 700; opacity: 0; }
    .hero-msg { font-size: 14px; font-weight: 500; fill: ${subText}; }
    .footer-mono { font-size: 11px; fill: ${muted}; letter-spacing: 0.6px; }

    /* CRT Power-On */
    .screen {
      transform-box: view-box;
      transform-origin: center center;
      animation: crtOn 0.95s cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    @keyframes crtOn {
      0% { opacity: 0; transform: scaleY(0.02) scaleX(0.75); }
      45% { opacity: 1; transform: scaleY(0.04) scaleX(1); }
      100% { opacity: 1; transform: scaleY(1) scaleX(1); }
    }

    /* Passing Scan Line */
    .scanline { animation: scan 5.8s linear infinite; }
    @keyframes scan {
      0% { transform: translateY(-48px); opacity: 0; }
      10% { opacity: 1; }
      85% { opacity: 0.9; }
      100% { transform: translateY(310px); opacity: 0; }
    }

    /* Glitch entrance + subtle periodic micro-glitch */
    .g-cyan { animation: gCyan 6.5s steps(1, end) infinite; opacity: 0; }
    .g-pink { animation: gPink 6.5s steps(1, end) infinite; opacity: 0; }
    .name-main { animation: nameSettle 1.1s ease-out both; }
    @keyframes nameSettle {
      0%, 40% { opacity: 0; transform: translateX(-3px); }
      55% { opacity: 1; transform: translateX(2px); }
      70% { transform: translateX(-1px); }
      100% { opacity: 1; transform: translateX(0); }
    }
    @keyframes gCyan {
      0%, 7%, 11%, 64%, 67%, 100% { opacity: 0; transform: translate(0, 0); }
      8% { opacity: 0.75; transform: translate(-4px, -1px); }
      9% { opacity: 0.6; transform: translate(3px, 1px); }
      10% { opacity: 0.45; transform: translate(-2px, 0); }
      65% { opacity: 0.65; transform: translate(-3px, 1px); }
      66% { opacity: 0.4; transform: translate(2px, -1px); }
    }
    @keyframes gPink {
      0%, 7%, 11%, 64%, 67%, 100% { opacity: 0; transform: translate(0, 0); }
      8% { opacity: 0.7; transform: translate(4px, 1px); }
      9% { opacity: 0.5; transform: translate(-3px, -1px); }
      10% { opacity: 0.35; transform: translate(2px, 0); }
      65% { opacity: 0.6; transform: translate(3px, -1px); }
      66% { opacity: 0.35; transform: translate(-2px, 1px); }
    }

    /* Rotating roles */
    .r0 { animation: rot0 9s ease-in-out infinite; }
    .r1 { animation: rot1 9s ease-in-out infinite; }
    .r2 { animation: rot2 9s ease-in-out infinite; }
    @keyframes rot0 {
      0%, 4% { opacity: 0; transform: translateY(6px); }
      8%, 29% { opacity: 1; transform: translateY(0); }
      33%, 100% { opacity: 0; transform: translateY(-6px); }
    }
    @keyframes rot1 {
      0%, 33% { opacity: 0; transform: translateY(6px); }
      37%, 62% { opacity: 1; transform: translateY(0); }
      66%, 100% { opacity: 0; transform: translateY(-6px); }
    }
    @keyframes rot2 {
      0%, 66% { opacity: 0; transform: translateY(6px); }
      70%, 94% { opacity: 1; transform: translateY(0); }
      99%, 100% { opacity: 0; transform: translateY(-6px); }
    }

    /* Ambient orbits and particles */
    .orb1 { transform-origin: 730px 148px; animation: spin 26s linear infinite; }
    .orb2 { transform-origin: 730px 148px; animation: spinRev 18s linear infinite; }
    .twinkle { animation: blinkSoft 3.4s ease-in-out infinite; }
    .pulse-dot { animation: blinkSoft 1.8s ease-in-out infinite; }
    .caret { animation: stepBlink 1s step-end infinite; }
    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes spinRev { from { transform: rotate(360deg); } to { transform: rotate(0deg); } }
    @keyframes blinkSoft { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
    @keyframes stepBlink { 50% { opacity: 0; } }

    @media (prefers-reduced-motion: reduce) {
      .screen, .scanline, .g-cyan, .g-pink, .name-main, .orb1, .orb2, .twinkle, .pulse-dot, .caret { animation: none; }
      .g-cyan, .g-pink, .scanline, .r1, .r2 { display: none; }
      .r0 { opacity: 1; animation: none; }
    }
  </style>

  <g clip-path="url(#vp)" class="screen">
    <!-- Base space backdrop -->
    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#bgGrad)" />
    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#grid)" />
    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#coreGlow)" />

    <!-- Neon top accent bar -->
    <rect x="0" y="0" width="${W}" height="4" fill="url(#neonEdge)" />

    <!-- Subtle starfield particles -->
    <g>${particleNodes}</g>

    <!-- Right-side ambient orbital emblem -->
    <g>
      <circle cx="730" cy="148" r="96" fill="none" stroke="${accent}" stroke-opacity="0.22" stroke-width="1" stroke-dasharray="4 6" class="orb1" />
      <circle cx="730" cy="148" r="64" fill="none" stroke="${secondary}" stroke-opacity="0.32" stroke-width="1.2" stroke-dasharray="16 8" class="orb2" />
      <g class="orb1">
        <circle cx="730" cy="52" r="4.5" fill="#06B6D4" />
        <circle cx="826" cy="148" r="3.5" fill="#EC4899" />
      </g>
      <g class="orb2">
        <circle cx="666" cy="148" r="4" fill="#7C3AED" />
      </g>
      <circle cx="730" cy="148" r="24" fill="${panel}" stroke="url(#neonEdge)" stroke-width="2" />
      <circle cx="730" cy="148" r="8" fill="${accent}" class="pulse-dot" />
    </g>

    <!-- Top OS telemetry strip -->
    <circle cx="34" cy="36" r="4.5" fill="${statusColor}" class="pulse-dot" />
    <text x="48" y="40" class="mono boot-meta">LEVEL 00 // SEJAL.EXE :: WAKE UP</text>

    <!-- State chip (top right) -->
    <rect x="${W - 266}" y="22" width="236" height="26" rx="13" fill="${statusColor}" fill-opacity="0.14" stroke="${statusColor}" stroke-opacity="0.55" stroke-width="1" />
    <text x="${W - 148}" y="39" text-anchor="middle" class="mono chip-txt">${escapeXml(statusTag)} · ${escapeXml(state.label)}</text>

    <!-- Glitching Display Name -->
    <text x="34" y="138" class="sans name g-cyan" fill="#06B6D4" aria-hidden="true">SEJAL SONI</text>
    <text x="34" y="138" class="sans name g-pink" fill="#EC4899" aria-hidden="true">SEJAL SONI</text>
    <text x="34" y="138" class="sans name name-main" fill="${titleFill}">SEJAL SONI</text>

    <!-- Rotating role line -->
    <text x="36" y="182" class="mono role r0" fill="${accent}">&gt; ${escapeXml(ROLES[0])}</text>
    <text x="36" y="182" class="mono role r1" fill="${secondary}">&gt; ${escapeXml(ROLES[1])}</text>
    <text x="36" y="182" class="mono role r2" fill="#EC4899">&gt; ${escapeXml(ROLES[2])}</text>

    <!-- Daily universe hero message -->
    <text x="36" y="218" class="sans hero-msg">${escapeXml(state.heroMessage)}</text>

    <!-- Bottom OS bar -->
    <line x1="34" y1="244" x2="${W - 34}" y2="244" stroke="${border}" stroke-width="1" stroke-opacity="0.7" />
    <text x="34" y="266" class="mono footer-mono">MOOD: ${escapeXml(state.mood.toUpperCase())}  ·  SYNC: ${escapeXml(state.date)} IST</text>
    <text x="${W - 46}" y="266" text-anchor="end" class="mono footer-mono">SCROLL TO UNLOCK 01</text>
    <rect x="${W - 40}" y="255" width="8" height="12" rx="1.5" fill="${accent}" class="caret" />

    <!-- Sweeping scan line -->
    <g class="scanline">
      <rect x="0" y="0" width="${W}" height="38" fill="url(#scanGrad)" />
      <line x1="0" y1="19" x2="${W}" y2="19" stroke="${secondary}" stroke-opacity="0.55" stroke-width="1" />
    </g>
  </g>

  <!-- Glass outer neon frame -->
  <rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="16" fill="none" stroke="${border}" stroke-width="1.5" />
</svg>
`;
}

function main() {
  const statePath = path.join(ROOT, "data", "universe-state.json");
  const state = JSON.parse(fs.readFileSync(statePath, "utf8"));
  const assetsDir = path.join(ROOT, "assets");
  fs.mkdirSync(assetsDir, { recursive: true });

  fs.writeFileSync(path.join(assetsDir, "sejal-hero-dark.svg"), buildHeroSvg(state, "dark"), "utf8");
  fs.writeFileSync(path.join(assetsDir, "sejal-hero-light.svg"), buildHeroSvg(state, "light"), "utf8");
  console.log(`Generated Level 0 hero SVGs for state ${state.id} (${state.date}).`);
}

main();
