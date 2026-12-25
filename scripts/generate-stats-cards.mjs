import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { escapeXml, getDatePartsInTimeZone, truncate } from "./lib/svg-utils.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const LANG_COLORS = {
  TypeScript: "#38BDF8",
  JavaScript: "#5EEAD4",
  Python: "#A78BFA",
  HTML: "#FB7185",
  CSS: "#2DD4BF",
  Shell: "#34D399",
  Java: "#F59E0B",
  "C++": "#F472B6",
  C: "#60A5FA",
  Go: "#22D3EE",
  Rust: "#FB923C",
  PHP: "#818CF8",
  Vue: "#4ADE80",
  Svelte: "#F97316",
  Dart: "#38BDF8",
  Kotlin: "#C084FC",
  "Jupyter Notebook": "#FBBF24",
  SCSS: "#F472B6",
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
    pct: Math.max(1, Math.round((count / total) * 100)),
    color: LANG_COLORS[name] || "#5EEAD4",
  }));
}

async function safeJson(res) {
  if (!res || !res.ok || res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function fetchGraphQL(username, token) {
  const query = `
    query($login: String!, $cursor: String) {
      user(login: $login) {
        followers { totalCount }
        repositories(first: 100, after: $cursor, ownerAffiliations: OWNER, privacy: PUBLIC) {
          totalCount
          pageInfo {
            hasNextPage
            endCursor
          }
          nodes {
            stargazerCount
            primaryLanguage { name }
          }
        }
        pullRequests(states: [OPEN, MERGED, CLOSED]) { totalCount }
        mergedPrs: pullRequests(states: MERGED) { totalCount }
        contributionsCollection {
          totalCommitContributions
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

  const headers = {
    "User-Agent": "Sejalsoni30-stats-cards",
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  let cursor = null;
  let hasNextPage = true;
  let firstUser = null;
  const repoNodes = [];

  while (hasNextPage) {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers,
      body: JSON.stringify({ query, variables: { login: username, cursor } }),
    });
    if (!res.ok) throw new Error(`GraphQL ${res.status}`);
    const payload = await res.json();
    if (payload.errors || !payload.data?.user) {
      throw new Error(payload.errors?.[0]?.message || "GraphQL invalid response");
    }
    const u = payload.data.user;
    if (!firstUser) firstUser = u;
    const conn = u.repositories;
    repoNodes.push(...(conn?.nodes || []));
    hasNextPage = Boolean(conn?.pageInfo?.hasNextPage);
    cursor = conn?.pageInfo?.endCursor || null;
  }

  const langMap = {};
  let stars = 0;
  for (const r of repoNodes) {
    stars += r.stargazerCount || 0;
    if (r.primaryLanguage?.name) {
      langMap[r.primaryLanguage.name] = (langMap[r.primaryLanguage.name] || 0) + 1;
    }
  }

  const days = (firstUser.contributionsCollection?.contributionCalendar?.weeks || [])
    .flatMap((w) => w.contributionDays || [])
    .sort((a, b) => a.date.localeCompare(b.date));
  const streaks = computeStreaks(days);

  const restHeaders = {
    "User-Agent": "Sejalsoni30-stats-cards",
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
  };
  const [userRes, commitsRes, prsRes, mergedRes] = await Promise.all([
    fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers: restHeaders }),
    fetch(`https://api.github.com/search/commits?q=author:${encodeURIComponent(username)}`, { headers: restHeaders }),
    fetch(`https://api.github.com/search/issues?q=is:pr+user:${encodeURIComponent(username)}`, { headers: restHeaders }),
    fetch(`https://api.github.com/search/issues?q=is:pr+is:merged+user:${encodeURIComponent(username)}`, { headers: restHeaders }),
  ]);

  const restUser = await safeJson(userRes);
  const commitsJson = await safeJson(commitsRes);
  const prsJson = await safeJson(prsRes);
  const mergedJson = await safeJson(mergedRes);

  const totalRepos = Math.max(
    Number(restUser?.public_repos ?? 0),
    Number(firstUser.repositories?.totalCount ?? 0),
    repoNodes.length
  );

  return {
    source: "graphql",
    stars,
    repos: totalRepos,
    followers: firstUser.followers?.totalCount ?? 0,
    prs: Number(prsJson?.total_count ?? firstUser.pullRequests?.totalCount ?? 0),
    mergedPrs: Number(mergedJson?.total_count ?? firstUser.mergedPrs?.totalCount ?? 0),
    commits: Number(commitsJson?.total_count ?? firstUser.contributionsCollection?.totalCommitContributions ?? 0),
    contributions: firstUser.contributionsCollection?.contributionCalendar?.totalContributions ?? null,
    streak: streaks.current,
    langs: formatLangs(langMap),
  };
}

async function fetchPaginatedRestRepos(username, headers) {
  const all = [];
  for (let page = 1; page <= 20; page += 1) {
    const res = await fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&type=owner&page=${page}`,
      { headers }
    );
    if (!res.ok) throw new Error(`REST repos API ${res.status}`);
    const batch = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) break;
    all.push(...batch.filter((r) => !r.private));
    if (batch.length < 100) break;
  }
  return all;
}

function readCachedStatsFallback() {
  const metricsPath = path.join(ROOT, "data", "repo-metrics.json");
  if (!fs.existsSync(metricsPath)) return null;
  const cached = JSON.parse(fs.readFileSync(metricsPath, "utf8"));
  const allRepos = cached.allRepos || [];
  const langMap = {};
  let stars = 0;
  for (const r of allRepos) {
    stars += Number(r.stars || 0);
    if (r.language) langMap[r.language] = (langMap[r.language] || 0) + 1;
  }
  return {
    source: "cached-metrics",
    stars,
    repos: Math.max(Number(cached.totals?.publicRepos ?? 0), allRepos.length),
    followers: 0,
    prs: Number(cached.totals?.totalPrs ?? 0),
    mergedPrs: Number(cached.totals?.mergedPrs ?? 0),
    commits: Number(cached.totals?.publicCommits ?? 0),
    contributions: null,
    streak: null,
    langs: formatLangs(langMap),
  };
}

async function fetchRest(username) {
  const headers = {
    "User-Agent": "Sejalsoni30-stats-cards",
    Accept: "application/vnd.github+json",
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  try {
    const [userRes, repos, commitsRes, prsRes, mergedRes] = await Promise.all([
      fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers }),
      fetchPaginatedRestRepos(username, headers),
      fetch(`https://api.github.com/search/commits?q=author:${encodeURIComponent(username)}`, { headers }),
      fetch(`https://api.github.com/search/issues?q=is:pr+user:${encodeURIComponent(username)}`, { headers }),
      fetch(`https://api.github.com/search/issues?q=is:pr+is:merged+user:${encodeURIComponent(username)}`, { headers }),
    ]);

    const user = await safeJson(userRes);
    const commitsJson = await safeJson(commitsRes);
    const prsJson = await safeJson(prsRes);
    const mergedJson = await safeJson(mergedRes);
    const cached = readCachedStatsFallback();

    const langMap = {};
    let stars = 0;
    for (const r of repos) {
      stars += r.stargazers_count || 0;
      if (r.language) langMap[r.language] = (langMap[r.language] || 0) + 1;
    }

    return {
      source: "rest",
      stars,
      repos: Math.max(Number(user?.public_repos ?? 0), repos.length),
      followers: Number(user?.followers ?? 0),
      prs: Number(prsJson?.total_count ?? cached?.prs ?? 0),
      mergedPrs: Number(mergedJson?.total_count ?? cached?.mergedPrs ?? 0),
      commits: Number(commitsJson?.total_count ?? cached?.commits ?? 0),
      contributions: null,
      streak: null,
      langs: formatLangs(langMap),
    };
  } catch (err) {
    const cached = readCachedStatsFallback();
    if (cached && cached.repos > 0) {
      console.warn(`REST unavailable (${err.message}); using cached repo-metrics.json (${cached.repos} repos).`);
      return cached;
    }
    throw err;
  }
}

function buildStatsCardSvg(stats, dateInfo, theme) {
  const isDark = theme === "dark";
  const border = isDark ? "#115E59" : "#0F172A";
  const W = 438;
  const H = 174;

  const rows = [
    ["Public Repos", String(stats.repos)],
    ["Total Stars", String(stats.stars)],
    ["Public Commits", String(stats.commits)],
    ["Pull Requests", String(stats.prs)],
    stats.contributions !== null
      ? ["1Y Contributions", `${stats.contributions} (${stats.streak}d streak)`]
      : ["Merged PRs", String(stats.mergedPrs ?? 0)],
  ];

  const rowNodes = rows
    .map(([k, v], i) => {
      const y = 62 + i * 22;
      return `<text x="22" y="${y}" class="sans key">${escapeXml(k)}</text>
    <text x="${W - 22}" y="${y}" text-anchor="end" class="mono val">${escapeXml(v)}</text>`;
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
    .hdr { font-size: 15px; font-weight: 800; fill: #FFFFFF; }
    .dt { font-size: 10.5px; fill: #99F6E4; opacity: 0.85; }
    .key { font-size: 12.5px; font-weight: 600; fill: #CBD5E1; }
    .val { font-size: 13px; font-weight: 800; fill: #5EEAD4; }
  </style>
  <g clip-path="url(#gsClip)">
    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#gsBg)" />
    <text x="22" y="34" class="sans hdr">GitHub Stats</text>
    <text x="${W - 22}" y="34" text-anchor="end" class="mono dt">sync ${escapeXml(dateInfo.isoDate)}</text>
    ${rowNodes}
  </g>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="12" fill="none" stroke="${border}" stroke-opacity="0.65" stroke-width="1.2" />
</svg>
`;
}

function buildLangsCardSvg(stats, theme) {
  const isDark = theme === "dark";
  const border = isDark ? "#115E59" : "#0F172A";
  const W = 438;
  const H = 174;
  const barX = 124;
  const maxBarW = 240;

  const topList = stats.langs.slice(0, 5);
  const maxPct = Math.max(...topList.map((l) => l.pct), 1);

  const rows = topList
    .map((l, idx) => {
      const y = 62 + idx * 22;
      const bw = Math.max(18, Math.round((l.pct / maxPct) * maxBarW));
      return `<text x="22" y="${y}" class="sans key">${escapeXml(truncate(l.name, 14))}</text>
    <rect x="${barX}" y="${y - 9}" width="${maxBarW}" height="9" rx="4.5" fill="#1E293B" fill-opacity="0.7" />
    <rect x="${barX}" y="${y - 9}" width="${bw}" height="9" rx="4.5" fill="${l.color}" />
    <text x="${W - 22}" y="${y}" text-anchor="end" class="mono pct">${l.pct}%</text>`;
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
  </defs>
  <style>
    .sans { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .hdr { font-size: 15px; font-weight: 800; fill: #FFFFFF; }
    .sub { font-size: 10.5px; fill: #A7F3D0; opacity: 0.85; }
    .key { font-size: 12.5px; font-weight: 600; fill: #E2E8F0; }
    .pct { font-size: 11.5px; font-weight: 700; fill: #A7F3D0; }
  </style>
  <g clip-path="url(#tlClip)">
    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#tlBg)" />
    <text x="22" y="34" class="sans hdr">Top Languages</text>
    <text x="${W - 22}" y="34" text-anchor="end" class="mono sub">${stats.repos} public repos</text>
    ${rows}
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
  console.log(`Generated dark-teal stats cards via ${stats.source} (${stats.repos} repos, ${stats.commits} commits, ${stats.prs} PRs).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
