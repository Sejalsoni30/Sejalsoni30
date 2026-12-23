import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { escapeXml, getDatePartsInTimeZone, PALETTE } from "./lib/svg-utils.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function buildTypingSvg(theme) {
  const c = PALETTE[theme];
  const lines = [
    "Full-Stack Developer",
    "AI & GenAI Builder",
    "Open for Remote Software Engineer Roles",
  ];
  const width = 460;
  const height = 34;
  const totalSec = 10.5;
  const seg = totalSec / lines.length;

  const lineStyles = lines
    .map((_, i) => {
      const start = ((i * seg) / totalSec) * 100;
      const inEnd = start + 5;
      const outStart = start + (seg / totalSec) * 100 - 6;
      const end = start + (seg / totalSec) * 100;
      return `
        @keyframes show${i} {
          0%, ${Math.max(0, start - 0.1).toFixed(2)}% { opacity: 0; transform: translateY(4px); }
          ${inEnd.toFixed(2)}%, ${outStart.toFixed(2)}% { opacity: 1; transform: translateY(0); }
          ${end.toFixed(2)}%, 100% { opacity: 0; transform: translateY(-4px); }
        }
        .l${i} { animation: show${i} ${totalSec}s ease-in-out infinite; }
      `;
    })
    .join("\n");

  const lineNodes = lines
    .map(
      (line, i) =>
        `<text class="txt l${i}" x="0" y="23" fill="${c.blue}">${escapeXml(line)}</text>`
    )
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(lines.join(" · "))}">
  <style>
    .txt {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
      font-size: 16.5px;
      font-weight: 700;
      opacity: 0;
    }
    .caret {
      animation: blink 1s step-end infinite;
    }
    @keyframes blink { 50% { opacity: 0; } }
    ${lineStyles}
    @media (prefers-reduced-motion: reduce) {
      .l0 { opacity: 1; animation: none; }
      .l1, .l2, .caret { display: none; }
    }
  </style>
  ${lineNodes}
</svg>
`;
}

function buildModeSvg(mode, dateInfo, theme, modeIndex, totalModes) {
  const c = PALETTE[theme];
  const accent = theme === "dark" ? mode.accentDark : mode.accentLight;
  const gradEnd = theme === "dark" ? "#A855F7" : "#7C3AED";
  const gradPink = theme === "dark" ? "#F472B6" : "#DB2777";
  const titlebarBg = theme === "dark" ? "#1E293B" : "#E2E8F0";

  const width = 860;
  const height = 196;

  const asciiLines = mode.ascii
    .map(
      (line, idx) =>
        `<text x="40" y="${96 + idx * 18}" class="ascii">${escapeXml(line)}</text>`
    )
    .join("\n    ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Today's mode: ${escapeXml(mode.label)} — ${escapeXml(mode.message)}">
  <defs>
    <linearGradient id="topBar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${accent}" />
      <stop offset="55%" stop-color="${gradEnd}" />
      <stop offset="100%" stop-color="${gradPink}" />
    </linearGradient>
    <linearGradient id="asciiBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="${theme === "dark" ? "0.14" : "0.10"}" />
      <stop offset="100%" stop-color="${gradEnd}" stop-opacity="${theme === "dark" ? "0.08" : "0.06"}" />
    </linearGradient>
    <clipPath id="cardClip">
      <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="12" />
    </clipPath>
  </defs>

  <style>
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace; }
    .sans { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; }
    .titlebar-text { font-size: 12px; font-weight: 600; fill: ${c.muted}; }
    .prompt { font-size: 13px; fill: ${c.muted}; }
    .cmd { font-size: 13px; fill: ${c.text}; font-weight: 600; }
    .mode-title { font-size: 24px; font-weight: 800; fill: ${accent}; letter-spacing: 0.8px; }
    .status { font-size: 13px; fill: ${c.muted}; }
    .msg { font-size: 14.5px; fill: ${c.text}; font-weight: 500; }
    .ascii { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 15px; font-weight: 700; fill: ${accent}; }
    .badge { font-size: 11px; font-weight: 700; fill: ${accent}; letter-spacing: 0.5px; }
    .meta { font-size: 11px; fill: ${c.muted}; }
    .pulse { animation: pulse 2.2s ease-in-out infinite; }
    .cursor { animation: blink 1s step-end infinite; }
    .scan { animation: floatIn 0.8s ease-out both; }
    .ascii-box { animation: glow 3.6s ease-in-out infinite; }
    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.35; }
    }
    @keyframes blink {
      0%, 49% { opacity: 1; }
      50%, 100% { opacity: 0; }
    }
    @keyframes glow {
      0%, 100% { opacity: 0.92; }
      50% { opacity: 1; }
    }
    @keyframes floatIn {
      from { opacity: 0; transform: translateY(3px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @media (prefers-reduced-motion: reduce) {
      .pulse, .cursor, .scan, .ascii-box { animation: none; }
    }
  </style>

  <g clip-path="url(#cardClip)">
    <!-- Card background -->
    <rect x="0" y="0" width="${width}" height="${height}" fill="${c.surface}" />

    <!-- Top title bar -->
    <rect x="0" y="0" width="${width}" height="34" fill="${titlebarBg}" />
    <rect x="0" y="0" width="${width}" height="3" fill="url(#topBar)" />

    <!-- Traffic dots -->
    <circle cx="20" cy="18" r="5" fill="#F472B6" />
    <circle cx="38" cy="18" r="5" fill="#A855F7" />
    <circle cx="56" cy="18" r="5" fill="#22D3EE" />

    <text x="76" y="22" class="mono titlebar-text">sejal@dev:~/today — zsh</text>
    <text x="${width - 20}" y="22" text-anchor="end" class="mono meta">${escapeXml(dateInfo.isoDate)} IST · ${modeIndex + 1}/${totalModes}</text>

    <!-- ASCII panel -->
    <g class="ascii-box">
      <rect x="22" y="54" width="136" height="122" rx="10" fill="url(#asciiBg)" stroke="${accent}" stroke-opacity="0.45" stroke-width="1" />
      <g xml:space="preserve">
        ${asciiLines}
      </g>
    </g>

    <!-- Terminal output -->
    <g class="scan">
      <text x="180" y="72" class="mono">
        <tspan class="prompt">sejal@dev:~$ </tspan>
        <tspan class="cmd">${escapeXml(mode.command)}</tspan>
      </text>

      <!-- Live indicator + Mode badge -->
      <circle cx="186" cy="103" r="5" fill="${accent}" class="pulse" />
      <text x="200" y="109" class="mono mode-title">${escapeXml(mode.label)}</text>

      <!-- Chip -->
      <rect x="${width - 156}" y="89" width="134" height="24" rx="12" fill="${accent}" fill-opacity="0.16" stroke="${accent}" stroke-opacity="0.5" stroke-width="1" />
      <text x="${width - 89}" y="105" text-anchor="middle" class="mono badge">TODAY'S MODE</text>

      <!-- Status line -->
      <text x="180" y="133" class="mono status">&gt; ${escapeXml(mode.status)}</text>

      <!-- Message -->
      <text x="180" y="160" class="sans msg">${escapeXml(mode.message)}</text>
      <rect x="180" y="170" width="9" height="3" rx="1.5" fill="${accent}" class="cursor" />
    </g>
  </g>

  <!-- Crisp border -->
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="12" fill="none" stroke="${c.border}" stroke-width="1.5" />
</svg>
`;
}

function main() {
  const modesPath = path.join(ROOT, "data", "modes.json");
  const modes = JSON.parse(fs.readFileSync(modesPath, "utf8"));
  if (!Array.isArray(modes) || modes.length < 8) {
    throw new Error("Expected at least 8 modes in data/modes.json");
  }

  const timeZone = process.env.MODE_TZ || "Asia/Kolkata";
  const dateInfo = getDatePartsInTimeZone(new Date(), timeZone);
  const overrideId = (process.env.MODE_OVERRIDE || "").trim().toLowerCase();

  let modeIndex = ((dateInfo.dayEpoch % modes.length) + modes.length) % modes.length;
  if (overrideId) {
    const found = modes.findIndex((m) => m.id.toLowerCase() === overrideId);
    if (found !== -1) modeIndex = found;
  }

  const mode = modes[modeIndex];
  const assetsDir = path.join(ROOT, "assets");
  fs.mkdirSync(assetsDir, { recursive: true });

  fs.writeFileSync(path.join(assetsDir, "mode-dark.svg"), buildModeSvg(mode, dateInfo, "dark", modeIndex, modes.length), "utf8");
  fs.writeFileSync(path.join(assetsDir, "mode-light.svg"), buildModeSvg(mode, dateInfo, "light", modeIndex, modes.length), "utf8");
  fs.writeFileSync(path.join(assetsDir, "typing-dark.svg"), buildTypingSvg("dark"), "utf8");
  fs.writeFileSync(path.join(assetsDir, "typing-light.svg"), buildTypingSvg("light"), "utf8");

  console.log(`Generated mode SVGs: ${mode.label} (${modeIndex + 1}/${modes.length}) for ${dateInfo.isoDate} [${timeZone}]`);
}

main();
