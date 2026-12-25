import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { escapeXml, getDatePartsInTimeZone } from "./lib/svg-utils.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const LANG_COLORS = {
  TypeScript: "#38BDF8",
  JavaScript: "#FBBF24",
  Python: "#A78BFA",
  HTML: "#FB7185",
  CSS: "#2DD4BF",
  Shell: "#34D399",
};

function computeStreaks(days) {
  if (!days.length) return { current: 0, longest: 0 };
  let longest = 0;
  let running = 0;
  for (const d of days) {
    if (d.contributionCount > 0) {
      running += 1;
      if (running > longest) longest = running;
    } else {
      running = 0;
    }
  }
  let current = 0;
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].contributionCount === 0) idx -= 1;
  while (idx >= 0 && days[idx].contributionCount > 0) {
    current += 1;
    idx -= 1;
  }
  return { current, longest };
}

function formatLangs(langMap) {
  const entries = Object.entries(langMap).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, [, n]) => s + n, 0) || 1;
  return entries.slice(0, 5).map(([name, count]) => ({
    name,
    pct: Math.round((count / total) * 100),
    color: LANG_COLORS[name] || "#5EEAD4",
  }));
}

async function fetchGraphQL(username, token) {
  const query = `
    query($login: String!) {
      user(login: $login) {
        followers { totalCount }
        repositories(ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
          totalCount
          nodes {
            stargazerCount
            primaryLanguage { name }
          }
        }
        pullRequests(states: [OPEN, MERGED, CLOSED]) { totalCount }
        contributionsCollection {
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays { date contributionCount }
            }
          }
        }
      }
    }
  `;
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      "User-Agent": "Sejalsoni30-stats-cards",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables: { login: username } }),
  });
  if (!res.ok) throw new Error(`GraphQL ${res.status}`);
  const payload = await res.json();
  if (payload.errors || !payload.data?.user) throw new Error("GraphQL invalid response");
  const u = payload.data.user;
  const repoNodes = u.repositories?.nodes || [];
  const langMap = {};
  let stars = 0;
  for (const r of repoNodes) {
    stars += r.stargazerCount || 0;
    if (r.primaryLanguage?.name) {
      langMap[r.primaryLanguage.name] = (langMap[r.primaryLanguage.name] || 0) + 1;
    }
  }
  const days = (u.contributionsCollection?.contributionCalendar?.weeks || [])
    .flatMap((w) => w.contributionDays || [])
    .sort((a, b) => a.date.localeCompare(b.date));
  const streaks = computeStreaks(days);

  return {
    source: "graphql",
    stars,
    repos: u.repositories?.totalCount ?? repoNodes.length,
    followers: u.followers?.totalCount ?? 0,
    prs: u.pullRequests?.totalCount ?? 0,
    contributions: u.contributionsCollection?.contributionCalendar?.totalContributions ?? null,
    streak: streaks.current,
    langs: formatLangs(langMap),
  };
}

async function fetchRest(username) {
  const headers = {
    "User-Agent": "Sejalsoni30-stats-cards",
    Accept: "application/vnd.github+json",
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const [userRes, reposRes] = await Promise.all([
    fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers }),
    fetch(`https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&type=owner`, { headers }),
  ]);
  if (!userRes.ok || !reposRes.ok) throw new Error("REST API error");
  const user = await userRes.json();
  const repos = (await reposRes.json()).filter((r) => !r.fork && !r.archived);
  const langMap = {};
  let stars = 0;
  for (const r of repos) {
    stars += r.stargazers_count || 0;
    if (r.language) langMap[r.language] = (langMap[r.language] || 0) + 1;
  }
  return {
    source: "rest",
    stars,
    repos: repos.length,
    followers: user.followers ?? 0,
    prs: null,
    contributions: null,
    streak: null,
    langs: formatLangs(langMap),
  };
}

function buildStatsCardSvg(stats, dateInfo, theme) {
  const isDark = theme === "dark";
  const border = isDark ? "#115E59" : "#0F172A";
  const W = 438;
  const H = 120;

  const items =
    stats.contributions !== null
      ? [
          ["Total Stars", String(stats.stars)],
          ["1Y Contribs", String(stats.contributions)],
          ["Pull Requests", String(stats.prs)],
          ["Streak", `${stats.streak}d`],
        ]
      : [
          ["Total Stars", String(stats.stars)],
          ["Public Repos", String(stats.repos)],
          ["Followers", String(stats.followers)],
          ["Top Stack", stats.langs[0]?.name || "—"],
        ];

  const cols = items
    .map(([k, v], i) => {
      const x = 22 + i * 102;
      return `<text x="${x}" y="70" class="mono val">${escapeXml(v)}</text>
    <text x="${x}" y="89" class="sans key">${escapeXml(k)}</text>`;
    })
    .join("\n    ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="GitHub Stats for Sejalsoni30">
  <defs>
    <linearGradient id="gsBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0F172A" />
      <stop offset="60%" stop-color="#133840" />
      <stop offset="100%" stop-color="#0F766E" />
    </linearGradient>
    <clipPath id="gsClip"><rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="12" /></clipPath>
  </defs>
  <style>
    .sans { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .hdr { font-size: 14px; font-weight: 800; fill: #FFFFFF; }
    .dt { font-size: 10.5px; fill: #99F6E4; opacity: 0.85; }
    .val { font-size: 17px; font-weight: 800; fill: #5EEAD4; }
    .key { font-size: 11px; font-weight: 600; fill: #CBD5E1; }
  </style>
  <g clip-path="url(#gsClip)">
    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#gsBg)" />
    <text x="22" y="34" class="sans hdr">GitHub Stats</text>
    <text x="${W - 20}" y="34" text-anchor="end" class="mono dt">sync ${escapeXml(dateInfo.isoDate)}</text>
    ${cols}
  </g>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="12" fill="none" stroke="${border}" stroke-opacity="0.65" stroke-width="1.2" />
</svg>
`;
}

function buildLangsCardSvg(stats, theme) {
  const isDark = theme === "dark";
  const border = isDark ? "#115E59" : "#0F172A";
  const W = 438;
  const H = 120;
  const barX = 22;
  const barY = 56;
  const barW = W - 44;

  const totalPct = stats.langs.reduce((s, l) => s + l.pct, 0) || 1;
  let cx = barX;
  const segs = stats.langs
    .map((l, idx) => {
      const w =
        idx === stats.langs.length - 1
          ? barX + barW - cx
          : Math.max(8, Math.round((l.pct / totalPct) * barW));
      const rect = `<rect x="${cx}" y="${barY}" width="${Math.max(0, w)}" height="8" fill="${l.color}" />`;
      cx += w;
      return rect;
    })
    .join("");

  const labels = stats.langs
    .slice(0, 4)
    .map((l, idx) => {
      const lx = 22 + idx * 101;
      return `<circle cx="${lx + 4}" cy="88" r="4" fill="${l.color}" /><text x="${lx + 12}" y="92" class="mono lg">${escapeXml(l.name)} ${l.pct}%</text>`;
    })
    .join("\n    ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Top Languages across Sejalsoni30 public repositories">
  <defs>
    <linearGradient id="tlBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0F172A" />
      <stop offset="55%" stop-color="#114B47" />
      <stop offset="100%" stop-color="#059669" />
    </linearGradient>
    <clipPath id="tlClip"><rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="12" /></clipPath>
    <clipPath id="tlBar"><rect x="${barX}" y="${barY}" width="${barW}" height="8" rx="4" /></clipPath>
  </defs>
  <style>
    .sans { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .hdr { font-size: 14px; font-weight: 800; fill: #FFFFFF; }
    .sub { font-size: 10.5px; fill: #A7F3D0; opacity: 0.85; }
    .lg { font-size: 10px; font-weight: 600; fill: #E2E8F0; }
  </style>
  <g clip-path="url(#tlClip)">
    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#tlBg)" />
    <text x="22" y="34" class="sans hdr">Top Languages</text>
    <text x="${W - 20}" y="34" text-anchor="end" class="mono sub">${stats.repos} public repos</text>
    <g clip-path="url(#tlBar)">
      <rect x="${barX}" y="${barY}" width="${barW}" height="8" fill="#1E293B" />
      ${segs}
    </g>
    ${labels}
  </g>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="12" fill="none" stroke="${border}" stroke-opacity="0.65" stroke-width="1.2" />
</svg>
`;
}

async function main() {
  const username = process.env.GH_USERNAME || "Sejalsoni30";
  const token = process.env.GITHUB_TOKEN || "";
  const dateInfo = getDatePartsInTimeZone(new Date(), "Asia/Kolkata");

  let stats;
  if (token) {
    try {
      stats = await fetchGraphQL(username, token);
    } catch (err) {
      console.warn(`GraphQL unavailable, using REST: ${err.message}`);
      stats = await fetchRest(username);
    }
  } else {
    stats = await fetchRest(username);
  }

  const assetsDir = path.join(ROOT, "assets");
  fs.mkdirSync(assetsDir, { recursive: true });
  for (const theme of ["dark", "light"]) {
    fs.writeFileSync(path.join(assetsDir, `stats-summary-${theme}.svg`), buildStatsCardSvg(stats, dateInfo, theme), "utf8");
    fs.writeFileSync(path.join(assetsDir, `stats-langs-${theme}.svg`), buildLangsCardSvg(stats, theme), "utf8");
  }
  console.log(`Generated dark-teal stats cards via ${stats.source} (${stats.repos} repos, ${stats.stars} stars).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
