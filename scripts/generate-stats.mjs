import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { escapeXml, getDatePartsInTimeZone, PALETTE } from "./lib/svg-utils.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const LANG_COLORS = {
  TypeScript: "#38BDF8",
  JavaScript: "#FBBF24",
  Python: "#A855F7",
  CSS: "#F472B6",
  HTML: "#FB7185",
  Shell: "#34D399",
  PHP: "#818CF8",
};

function computeStreaks(days) {
  // days sorted ascending: [{ date: 'YYYY-MM-DD', contributionCount: number }]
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
  // Allow today to still be 0 if yesterday had a contribution
  if (idx >= 0 && days[idx].contributionCount === 0) idx -= 1;
  while (idx >= 0 && days[idx].contributionCount > 0) {
    current += 1;
    idx -= 1;
  }
  return { current, longest };
}

async function fetchGraphQLStats(username, token) {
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
          totalCommitContributions
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
              }
            }
          }
        }
      }
    }
  `;
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      "User-Agent": "Sejalsoni30-stats-generator",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables: { login: username } }),
  });
  if (!res.ok) {
    throw new Error(`GraphQL ${res.status}: ${await res.text()}`);
  }
  const payload = await res.json();
  if (payload.errors) {
    throw new Error(`GraphQL errors: ${JSON.stringify(payload.errors)}`);
  }
  const u = payload.data?.user;
  if (!u) throw new Error("User not found in GraphQL response");

  const repoNodes = u.repositories?.nodes || [];
  const totalStars = repoNodes.reduce((sum, r) => sum + (r.stargazerCount || 0), 0);
  const langMap = {};
  for (const r of repoNodes) {
    const name = r.primaryLanguage?.name;
    if (name) langMap[name] = (langMap[name] || 0) + 1;
  }

  const days = (u.contributionsCollection?.contributionCalendar?.weeks || [])
    .flatMap((w) => w.contributionDays || [])
    .sort((a, b) => a.date.localeCompare(b.date));
  const streaks = computeStreaks(days);

  return {
    source: "graphql",
    publicRepos: u.repositories?.totalCount ?? repoNodes.length,
    stars: totalStars,
    followers: u.followers?.totalCount ?? 0,
    pullRequests: u.pullRequests?.totalCount ?? 0,
    contributionsYear: u.contributionsCollection?.contributionCalendar?.totalContributions ?? null,
    commitsYear: u.contributionsCollection?.totalCommitContributions ?? null,
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
    topLangs: formatTopLangs(langMap),
  };
}

async function fetchRestStats(username) {
  const headers = {
    "User-Agent": "Sejalsoni30-stats-generator",
    Accept: "application/vnd.github+json",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  const [userRes, reposRes] = await Promise.all([
    fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers }),
    fetch(`https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&type=owner`, { headers }),
  ]);
  if (!userRes.ok) throw new Error(`REST user ${userRes.status}`);
  if (!reposRes.ok) throw new Error(`REST repos ${reposRes.status}`);
  const user = await userRes.json();
  const repos = (await reposRes.json()).filter((r) => !r.fork && !r.archived);

  const stars = repos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
  const langMap = {};
  for (const r of repos) {
    if (r.language) langMap[r.language] = (langMap[r.language] || 0) + 1;
  }

  return {
    source: "rest",
    publicRepos: repos.length,
    stars,
    followers: user.followers ?? 0,
    pullRequests: null,
    contributionsYear: null,
    commitsYear: null,
    currentStreak: null,
    longestStreak: null,
    topLangs: formatTopLangs(langMap),
  };
}

function formatTopLangs(langMap) {
  const entries = Object.entries(langMap).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((sum, [, n]) => sum + n, 0) || 1;
  return entries.slice(0, 4).map(([name, count]) => ({
    name,
    count,
    pct: Math.round((count / total) * 100),
    color: LANG_COLORS[name] || "#60A5FA",
  }));
}

function buildStatsSvg(stats, dateInfo, theme) {
  const c = PALETTE[theme];
  const width = 460;
  const height = 212;
  const metrics =
    stats.contributionsYear !== null
      ? [
          { label: "CONTRIBUTIONS (1Y)", value: stats.contributionsYear.toLocaleString("en-US"), accent: c.cyan },
          { label: "CURRENT STREAK", value: `${stats.currentStreak}d`, accent: c.pink },
          { label: "PUBLIC REPOS", value: String(stats.publicRepos), accent: c.blue },
          { label: "PULL REQUESTS", value: String(stats.pullRequests), accent: c.purple },
        ]
      : [
          { label: "PUBLIC REPOS", value: String(stats.publicRepos), accent: c.blue },
          { label: "TOTAL STARS", value: String(stats.stars), accent: c.cyan },
          { label: "FOLLOWERS", value: String(stats.followers), accent: c.purple },
          { label: "TOP LANGUAGE", value: stats.topLangs[0]?.name || "—", accent: c.pink },
        ];

  const tiles = metrics
    .map((m, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 18 + col * 218;
      const y = 46 + row * 54;
      return `
    <g>
      <rect x="${x}" y="${y}" width="206" height="46" rx="8" fill="${c.surfaceAlt}" stroke="${c.border}" stroke-width="1" />
      <rect x="${x}" y="${y + 10}" width="3" height="26" rx="1.5" fill="${m.accent}" />
      <text x="${x + 14}" y="${y + 19}" class="k">${escapeXml(m.label)}</text>
      <text x="${x + 14}" y="${y + 38}" class="v" fill="${m.accent}">${escapeXml(m.value)}</text>
    </g>`;
    })
    .join("");

  // Stacked language bar (by public non-fork repo count)
  const barX = 18;
  const barY = 166;
  const barW = width - 36;
  const totalPct = stats.topLangs.reduce((s, l) => s + l.pct, 0) || 1;
  let cursorX = barX;
  const barSegs = stats.topLangs
    .map((l, idx) => {
      const w =
        idx === stats.topLangs.length - 1
          ? barX + barW - cursorX
          : Math.max(8, Math.round((l.pct / totalPct) * barW));
      const rect = `<rect x="${cursorX}" y="${barY}" width="${Math.max(0, w)}" height="8" fill="${l.color}" />`;
      cursorX += w;
      return rect;
    })
    .join("");

  const legendItems = stats.topLangs
    .map((l, i) => {
      const lx = 18 + i * 108;
      return `<g><circle cx="${lx + 4}" cy="191" r="4" fill="${l.color}" /><text x="${lx + 13}" y="195" class="lg">${escapeXml(l.name)} ${l.pct}%</text></g>`;
    })
    .join("");

  const subMeta =
    stats.longestStreak !== null
      ? `best streak ${stats.longestStreak}d · ${stats.stars}★`
      : `updated ${dateInfo.isoDate}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="GitHub snapshot for Sejalsoni30">
  <defs>
    <linearGradient id="sg" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${c.blue}" />
      <stop offset="50%" stop-color="${c.purple}" />
      <stop offset="100%" stop-color="${c.pink}" />
    </linearGradient>
    <clipPath id="sc">
      <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="12" />
    </clipPath>
    <clipPath id="barClip">
      <rect x="${barX}" y="${barY}" width="${barW}" height="8" rx="4" />
    </clipPath>
  </defs>
  <style>
    .t { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; font-size: 14px; font-weight: 800; fill: ${c.text}; }
    .m { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10.5px; fill: ${c.muted}; }
    .k { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 9.5px; font-weight: 600; fill: ${c.muted}; letter-spacing: 0.4px; }
    .v { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 17px; font-weight: 800; }
    .lg { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; fill: ${c.muted}; }
  </style>
  <g clip-path="url(#sc)">
    <rect x="0" y="0" width="${width}" height="${height}" fill="${c.surface}" />
    <rect x="0" y="0" width="${width}" height="3" fill="url(#sg)" />
    <text x="18" y="29" class="t">GitHub Snapshot</text>
    <text x="${width - 18}" y="29" text-anchor="end" class="m">${escapeXml(subMeta)}</text>
    ${tiles}
    <g clip-path="url(#barClip)">
      <rect x="${barX}" y="${barY}" width="${barW}" height="8" fill="${c.chipBg}" />
      ${barSegs}
    </g>
    ${legendItems}
  </g>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="12" fill="none" stroke="${c.border}" stroke-width="1.5" />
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
      stats = await fetchGraphQLStats(username, token);
    } catch (err) {
      console.warn(`GraphQL unavailable, falling back to REST: ${err.message}`);
      stats = await fetchRestStats(username);
    }
  } else {
    stats = await fetchRestStats(username);
  }

  const assetsDir = path.join(ROOT, "assets");
  fs.mkdirSync(assetsDir, { recursive: true });
  fs.writeFileSync(path.join(assetsDir, "stats-dark.svg"), buildStatsSvg(stats, dateInfo, "dark"), "utf8");
  fs.writeFileSync(path.join(assetsDir, "stats-light.svg"), buildStatsSvg(stats, dateInfo, "light"), "utf8");

  console.log(`Generated stats SVGs via ${stats.source} (${stats.publicRepos} public repos, ${stats.stars} stars).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
