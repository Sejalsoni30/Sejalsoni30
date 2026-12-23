import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  escapeXml,
  getDatePartsInTimeZone,
  getIsoWeekKey,
  PALETTE,
  safeHttpUrl,
  truncate,
} from "./lib/svg-utils.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const CARD_GRADIENTS = [
  { a: "#2563EB", b: "#06B6D4" }, // blue -> cyan
  { a: "#7C3AED", b: "#EC4899" }, // purple -> pink
  { a: "#0891B2", b: "#7C3AED" }, // cyan -> purple
];

function buildProjectBannerSvg(project, slotIndex, theme) {
  const c = PALETTE[theme];
  const grad = CARD_GRADIENTS[slotIndex % CARD_GRADIENTS.length];
  const width = 420;
  const height = 84;
  const displayName = truncate(project.name, 22);
  const langLabel = project.language || "Code";
  const statusLabel = project.homepage ? "LIVE" : "REPO";
  const fontSize = displayName.length > 16 ? 21 : 25;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(project.name)} (${escapeXml(langLabel)})">
  <defs>
    <linearGradient id="pg${slotIndex}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${theme === "dark" ? "#0F172A" : grad.a}" />
      <stop offset="55%" stop-color="${grad.a}" />
      <stop offset="100%" stop-color="${grad.b}" />
    </linearGradient>
    <clipPath id="pc${slotIndex}">
      <rect x="0" y="0" width="${width}" height="${height}" rx="10" />
    </clipPath>
  </defs>
  <style>
    .title { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; font-size: ${fontSize}px; font-weight: 800; fill: #FFFFFF; }
    .chip { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; font-weight: 700; fill: #FFFFFF; letter-spacing: 0.4px; }
    .meta { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; fill: #E2E8F0; opacity: 0.92; }
  </style>
  <g clip-path="url(#pc${slotIndex})">
    <rect x="0" y="0" width="${width}" height="${height}" fill="url(#pg${slotIndex})" />
    <circle cx="${width - 28}" cy="18" r="46" fill="#FFFFFF" fill-opacity="0.08" />
    <circle cx="${width - 70}" cy="${height + 12}" r="38" fill="#FFFFFF" fill-opacity="0.06" />
    <text x="18" y="38" class="title">${escapeXml(displayName)}</text>
    <text x="18" y="62" class="meta">${escapeXml(langLabel)} · updated ${escapeXml(project.pushedDate)}</text>
    <rect x="${width - 74}" y="18" width="56" height="22" rx="11" fill="#0F172A" fill-opacity="0.42" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="1" />
    <text x="${width - 46}" y="33" text-anchor="middle" class="chip">${escapeXml(statusLabel)}</text>
  </g>
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="10" fill="none" stroke="${c.border}" stroke-opacity="0.35" stroke-width="1.5" />
</svg>
`;
}

async function fetchRepos(username) {
  const headers = {
    "User-Agent": "Sejalsoni30-profile-updater",
    Accept: "application/vnd.github+json",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  const url = `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&type=owner&sort=pushed`;
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`GitHub API error (${res.status}): ${await res.text()}`);
  }
  return res.json();
}

function buildFactDescription(repo, ignored) {
  const raw = String(repo.description ?? "").replace(/\s+/g, " ").trim();
  const isIgnored = ignored.some((item) => item.toLowerCase() === raw.toLowerCase());
  if (raw && !isIgnored) {
    return truncate(raw, 108);
  }
  const lang = repo.language || "software";
  const hasDemo = Boolean(safeHttpUrl(repo.homepage));
  return hasDemo
    ? `Public ${lang} project with a live deployment.`
    : `Public ${lang} repository on GitHub.`;
}

async function main() {
  const config = JSON.parse(
    fs.readFileSync(path.join(ROOT, "data", "projects-config.json"), "utf8")
  );
  const now = new Date();
  const timeZone = config.timeZone || "Asia/Kolkata";
  const dateInfo = getDatePartsInTimeZone(now, timeZone);
  const weekOverrideRaw = process.env.WEEK_OFFSET_OVERRIDE;
  const weekInfo = getIsoWeekKey(now, timeZone);
  const weekIndex =
    weekOverrideRaw !== undefined && weekOverrideRaw !== "" && Number.isFinite(Number(weekOverrideRaw))
      ? weekInfo.weekIndex + Number(weekOverrideRaw)
      : weekInfo.weekIndex;

  const rawRepos = await fetchRepos(config.username);
  const excluded = new Set((config.excludeRepos || []).map((n) => n.toLowerCase()));
  const ignoredDesc = config.ignoreDescriptions || [];

  const eligible = rawRepos
    .filter((r) => !r.private)
    .filter((r) => config.includeForks || !r.fork)
    .filter((r) => config.includeArchived || !r.archived)
    .filter((r) => !excluded.has(String(r.name || "").toLowerCase()));

  if (eligible.length === 0) {
    throw new Error("No eligible public repositories found.");
  }

  const withHomepage = eligible.filter((r) => Boolean(safeHttpUrl(r.homepage)));
  const poolBase =
    config.preferWithHomepage && withHomepage.length >= config.count
      ? withHomepage
      : eligible;

  // Deterministic ordering by creation date so existing slots remain stable
  const pool = [...poolBase].sort((a, b) =>
    String(a.created_at || "").localeCompare(String(b.created_at || "")) ||
    String(a.name || "").localeCompare(String(b.name || ""))
  );

  const count = Math.min(config.count || 3, pool.length);
  const start = (((weekIndex * count) % pool.length) + pool.length) % pool.length;

  const selected = [];
  for (let i = 0; i < count; i += 1) {
    const repo = pool[(start + i) % pool.length];
    selected.push({
      name: String(repo.name),
      htmlUrl: safeHttpUrl(repo.html_url),
      homepage: safeHttpUrl(repo.homepage),
      description: buildFactDescription(repo, ignoredDesc),
      language: repo.language ? String(repo.language) : "Code",
      stars: Number(repo.stargazers_count) || 0,
      pushedDate: String(repo.pushed_at || "").slice(0, 10),
    });
  }

  const latestPushedRepo = [...eligible].sort((a, b) =>
    String(b.pushed_at || "").localeCompare(String(a.pushed_at || ""))
  )[0];

  const assetsDir = path.join(ROOT, "assets");
  fs.mkdirSync(assetsDir, { recursive: true });
  selected.forEach((proj, idx) => {
    fs.writeFileSync(
      path.join(assetsDir, `project-${idx + 1}-dark.svg`),
      buildProjectBannerSvg(proj, idx, "dark"),
      "utf8"
    );
    fs.writeFileSync(
      path.join(assetsDir, `project-${idx + 1}-light.svg`),
      buildProjectBannerSvg(proj, idx, "light"),
      "utf8"
    );
  });

  const state = {
    week: weekInfo.label,
    weekIndex,
    syncedDate: dateInfo.isoDate,
    poolSize: pool.length,
    totalEligibleRepos: eligible.length,
    latestPushed: latestPushedRepo
      ? {
          name: String(latestPushedRepo.name),
          htmlUrl: safeHttpUrl(latestPushedRepo.html_url),
          language: latestPushedRepo.language ? String(latestPushedRepo.language) : "Code",
          pushedDate: String(latestPushedRepo.pushed_at || "").slice(0, 10),
        }
      : null,
    selected,
  };

  fs.mkdirSync(path.join(ROOT, "data"), { recursive: true });
  fs.writeFileSync(
    path.join(ROOT, "data", "projects-state.json"),
    `${JSON.stringify(state, null, 2)}\n`,
    "utf8"
  );

  console.log(
    `Weekly projects (${state.week}, pool ${pool.length}/${eligible.length}): ${selected
      .map((s) => s.name)
      .join(", ")}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
