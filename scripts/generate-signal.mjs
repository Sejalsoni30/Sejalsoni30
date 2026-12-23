import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { escapeXml, getDatePartsInTimeZone, safeHttpUrl, truncate } from "./lib/svg-utils.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

async function fetchLatestPublicActivity(username) {
  const headers = {
    "User-Agent": "Sejalsoni30-sejal-exe",
    Accept: "application/vnd.github+json",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  const [userRes, reposRes] = await Promise.all([
    fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers }),
    fetch(`https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=pushed&per_page=15&type=owner`, { headers }),
  ]);
  if (!userRes.ok) throw new Error(`GitHub user API error ${userRes.status}`);
  if (!reposRes.ok) throw new Error(`GitHub repos API error ${reposRes.status}`);

  const user = await userRes.json();
  const repos = (await reposRes.json())
    .filter((r) => !r.private && !r.fork && !r.archived && r.name.toLowerCase() !== username.toLowerCase())
    .slice(0, 4)
    .map((r) => ({
      name: truncate(String(r.name), 26),
      fullName: String(r.name),
      language: r.language ? String(r.language) : "Code",
      pushedDate: String(r.pushed_at || "").slice(0, 10),
      htmlUrl: safeHttpUrl(r.html_url),
      homepage: safeHttpUrl(r.homepage),
    }));

  return {
    publicRepos: Number(user.public_repos) || repos.length,
    followers: Number(user.followers) || 0,
    latest: repos,
  };
}

function buildSignalSvg(signal, state, dateInfo, theme) {
  const isDark = theme === "dark";
  const bg = isDark ? "#080D1C" : "#FFFFFF";
  const rowBg = isDark ? "#0F172A" : "#F8FAFC";
  const border = isDark ? "#1E2D52" : "#CBD5E1";
  const text = isDark ? "#E6EDF3" : "#0F172A";
  const muted = isDark ? "#94A3B8" : "#475569";
  const accent = isDark ? state.accent : (state.accent === "#06B6D4" ? "#0891B2" : state.accent);
  const colors = ["#06B6D4", "#3B82F6", "#7C3AED", "#EC4899"];
  const W = 900;
  const H = 194;

  const cards = signal.latest
    .map((repo, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 22 + col * 434;
      const y = 54 + row * 56;
      const dotCol = colors[i % colors.length];
      const tag = repo.homepage ? "LIVE" : "REPO";
      return `<g>
      <rect x="${x}" y="${y}" width="422" height="46" rx="10" fill="${rowBg}" stroke="${border}" stroke-width="1" />
      <circle cx="${x + 18}" cy="${y + 23}" r="4.5" fill="${dotCol}" class="pulse" style="animation-delay:${(i * 0.4).toFixed(1)}s" />
      <text x="${x + 32}" y="${y + 20}" class="mono repo">${escapeXml(repo.name)}</text>
      <text x="${x + 32}" y="${y + 36}" class="mono meta">${escapeXml(repo.language)} · pushed ${escapeXml(repo.pushedDate)}</text>
      <rect x="${x + 356}" y="${y + 13}" width="50" height="20" rx="10" fill="${dotCol}" fill-opacity="0.16" stroke="${dotCol}" stroke-opacity="0.5" stroke-width="1" />
      <text x="${x + 381}" y="${y + 27}" text-anchor="middle" class="mono chip" fill="${dotCol}">${tag}</text>
    </g>`;
    })
    .join("\n    ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Level 08 Live Signal: latest public GitHub activity for Sejalsoni30">
  <defs>
    <linearGradient id="sigGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#06B6D4" />
      <stop offset="50%" stop-color="#7C3AED" />
      <stop offset="100%" stop-color="#EC4899" />
    </linearGradient>
    <clipPath id="sigClip"><rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="14" /></clipPath>
  </defs>
  <style>
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .hdr { font-size: 11.5px; font-weight: 700; fill: ${muted}; letter-spacing: 0.9px; }
    .repo { font-size: 13px; font-weight: 700; fill: ${text}; }
    .meta { font-size: 10.5px; fill: ${muted}; }
    .chip { font-size: 9.5px; font-weight: 700; letter-spacing: 0.5px; }
    .foot { font-size: 10.5px; fill: ${muted}; }
    .pulse { animation: ping 2.4s ease-in-out infinite; }
    @keyframes ping { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
    @media (prefers-reduced-motion: reduce) { .pulse { animation: none; } }
  </style>
  <g clip-path="url(#sigClip)">
    <rect x="0" y="0" width="${W}" height="${H}" fill="${bg}" />
    <rect x="0" y="0" width="${W}" height="3" fill="url(#sigGrad)" />
    <circle cx="28" cy="27" r="4.5" fill="${accent}" class="pulse" />
    <text x="42" y="31" class="mono hdr">LEVEL 08 // LIVE SIGNAL — RECENT PUBLIC ACTIVITY</text>
    <text x="${W - 22}" y="31" text-anchor="end" class="mono hdr">${signal.publicRepos} PUBLIC REPOS · SYNC ${escapeXml(dateInfo.isoDate)}</text>
    ${cards}
    <text x="22" y="179" class="mono foot">signal source: github rest api (public non-fork owner repos) · auto-refreshed daily</text>
  </g>
  <rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="14" fill="none" stroke="${border}" stroke-width="1.5" />
</svg>
`;
}

async function main() {
  const username = process.env.GH_USERNAME || "Sejalsoni30";
  const dateInfo = getDatePartsInTimeZone(new Date(), "Asia/Kolkata");
  const state = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "universe-state.json"), "utf8"));
  const signal = await fetchLatestPublicActivity(username);

  fs.writeFileSync(path.join(ROOT, "assets", "sejal-signal-dark.svg"), buildSignalSvg(signal, state, dateInfo, "dark"), "utf8");
  fs.writeFileSync(path.join(ROOT, "assets", "sejal-signal-light.svg"), buildSignalSvg(signal, state, dateInfo, "light"), "utf8");
  fs.writeFileSync(
    path.join(ROOT, "data", "signal-state.json"),
    `${JSON.stringify({ syncedDate: dateInfo.isoDate, ...signal }, null, 2)}\n`,
    "utf8"
  );
  console.log(`Generated Level 8 signal SVGs (${signal.latest.map((r) => r.fullName).join(", ")}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
