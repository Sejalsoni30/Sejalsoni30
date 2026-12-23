import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { escapeXml } from "./lib/svg-utils.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function buildMissionSvg(mission, theme) {
  const isDark = theme === "dark";
  const bg = isDark ? "#0B1226" : mission.accent;
  const W = 440;
  const H = 98;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeXml(mission.code)}: ${escapeXml(mission.name)} (${escapeXml(mission.classification)})">
  <defs>
    <linearGradient id="mg${mission.code}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bg}" />
      <stop offset="65%" stop-color="${mission.accent}" stop-opacity="${isDark ? "0.78" : "1"}" />
      <stop offset="100%" stop-color="${mission.secondary}" />
    </linearGradient>
    <clipPath id="mc${mission.code}"><rect x="0" y="0" width="${W}" height="${H}" rx="12" /></clipPath>
  </defs>
  <style>
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .sans { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; }
    .code { font-size: 11px; font-weight: 700; fill: #E2E8F0; letter-spacing: 0.9px; }
    .name { font-size: 27px; font-weight: 900; fill: #FFFFFF; letter-spacing: 0.4px; }
    .badge { font-size: 10px; font-weight: 700; fill: #FFFFFF; letter-spacing: 0.6px; }
  </style>
  <g clip-path="url(#mc${mission.code})">
    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#mg${mission.code})" />
    <circle cx="${W - 36}" cy="12" r="56" fill="#FFFFFF" fill-opacity="0.08" />
    <circle cx="${W - 92}" cy="${H + 14}" r="42" fill="#FFFFFF" fill-opacity="0.06" />
    <text x="20" y="30" class="mono code">MISSION // ${escapeXml(mission.code)}</text>
    <rect x="${W - 164}" y="14" width="144" height="22" rx="11" fill="#0F172A" fill-opacity="0.46" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="1" />
    <text x="${W - 92}" y="29" text-anchor="middle" class="mono badge">${escapeXml(mission.classification)}</text>
    <text x="20" y="71" class="sans name">${escapeXml(mission.name)}</text>
  </g>
</svg>
`;
}

function main() {
  const missions = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "missions.json"), "utf8"));
  missions.forEach((m, i) => {
    fs.writeFileSync(path.join(ROOT, "assets", `mission-${i + 1}-dark.svg`), buildMissionSvg(m, "dark"), "utf8");
    fs.writeFileSync(path.join(ROOT, "assets", `mission-${i + 1}-light.svg`), buildMissionSvg(m, "light"), "utf8");
  });
  console.log(`Generated ${missions.length * 2} Level 3 mission header SVGs.`);
}

main();
