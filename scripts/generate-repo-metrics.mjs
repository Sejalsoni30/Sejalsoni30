import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { escapeXml, safeHttpUrl } from "./lib/svg-utils.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

async function gh(url) {
  const headers = {
    "User-Agent": "Sejalsoni30-repo-metrics",
    Accept: "application/vnd.github+json",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  const res = await fetch(url, { headers });
  const text = res.ok && res.status !== 204 ? await res.text() : "";
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  const remHeader = res.headers.get("x-ratelimit-remaining");
  return {
    ok: res.ok,
    status: res.status,
    remaining: remHeader !== null ? Number(remHeader) : null,
    headers: res.headers,
    data,
  };
}

function repoSlugFromUrl(repoUrl) {
  const m = /github\.com\/([^/]+\/[^/]+?)(?:\.git)?\/?$/i.exec(String(repoUrl || ""));
  return m ? m[1] : "";
}

function normalizeUrlKey(url) {
  return String(url || "").trim().replace(/\/+$/, "").toLowerCase();
}

function readCache() {
  const outPath = path.join(ROOT, "data", "repo-metrics.json");
  if (!fs.existsSync(outPath)) {
    return { totals: null, featuredByUrl: new Map(), allByUrl: new Map(), allList: [] };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(outPath, "utf8"));
    const featuredByUrl = new Map();
    const allByUrl = new Map();
    for (const r of raw.repos || []) featuredByUrl.set(normalizeUrlKey(r.repoUrl), r);
    for (const r of raw.allRepos || []) allByUrl.set(normalizeUrlKey(r.repoUrl), r);
    return {
      totals: raw.totals || null,
      featuredByUrl,
      allByUrl,
      allList: Array.isArray(raw.allRepos) ? raw.allRepos : [],
    };
  } catch {
    return { totals: null, featuredByUrl: new Map(), allByUrl: new Map(), allList: [] };
  }
}

async function fetchRepoContributorsRest(slug) {
  const res = await gh(`https://api.github.com/repos/${slug}/contributors?per_page=4&anon=0`);
  if (!res.ok) return { ok: false, remaining: res.remaining, contributors: null };
  const contributors = Array.isArray(res.data)
    ? res.data
        .filter((c) => c.login && c.type !== "Bot")
        .slice(0, 4)
        .map((c) => ({
          login: String(c.login),
          contributions: Number(c.contributions) || 0,
        }))
    : [];
  return { ok: true, remaining: res.remaining, contributors };
}

async function fetchRepoDetailsRest(slug) {
  const [pullsOpen, pullsClosed, contrib, commitsHead] = await Promise.all([
    gh(`https://api.github.com/repos/${slug}/pulls?state=open&per_page=100`),
    gh(`https://api.github.com/repos/${slug}/pulls?state=closed&per_page=100`),
    gh(`https://api.github.com/repos/${slug}/contributors?per_page=4&anon=0`),
    gh(`https://api.github.com/repos/${slug}/commits?per_page=1`),
  ]);

  const remaining = commitsHead.remaining ?? contrib.remaining ?? pullsOpen.remaining ?? null;
  if (!pullsOpen.ok && !commitsHead.ok) {
    return { ok: false, remaining };
  }

  const openCount = Array.isArray(pullsOpen.data) ? pullsOpen.data.length : null;
  const closedList = Array.isArray(pullsClosed.data) ? pullsClosed.data : null;
  const mergedPrs = closedList ? closedList.filter((p) => Boolean(p.merged_at)).length : null;
  const prs = openCount !== null && closedList !== null ? openCount + closedList.length : null;

  let commits = null;
  if (commitsHead.ok) {
    const link = commitsHead.headers.get("link") || "";
    const lastMatch = /[?&]page=(\d+)>;\s*rel="last"/.exec(link);
    if (lastMatch) commits = Number(lastMatch[1]);
    else if (Array.isArray(commitsHead.data)) commits = commitsHead.data.length;
    else if (commitsHead.status === 204 || commitsHead.status === 409) commits = 0;
  }

  const contributors = contrib.ok && Array.isArray(contrib.data)
    ? contrib.data
        .filter((c) => c.login && c.type !== "Bot")
        .slice(0, 4)
        .map((c) => ({
          login: String(c.login),
          contributions: Number(c.contributions) || 0,
        }))
    : null;

  return { ok: true, remaining, prs, mergedPrs, commits, contributors };
}

async function fetchAllReposGraphQL(username, token, cache) {
  const query = `
    query($login: String!, $cursor: String) {
      user(login: $login) {
        repositories(first: 100, after: $cursor, ownerAffiliations: OWNER, privacy: PUBLIC, orderBy: { field: PUSHED_AT, direction: DESC }) {
          totalCount
          pageInfo {
            hasNextPage
            endCursor
          }
          nodes {
            name
            nameWithOwner
            url
            homepageUrl
            isFork
            isArchived
            pushedAt
            stargazerCount
            primaryLanguage { name }
            pullRequests(states: [OPEN, MERGED, CLOSED]) { totalCount }
            mergedPrs: pullRequests(states: MERGED) { totalCount }
            defaultBranchRef {
              target {
                ... on Commit {
                  history { totalCount }
                }
              }
            }
          }
        }
      }
    }
  `;

  const headers = {
    "User-Agent": "Sejalsoni30-repo-metrics",
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  let cursor = null;
  let hasNextPage = true;
  let totalCount = 0;
  const nodes = [];

  while (hasNextPage) {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers,
      body: JSON.stringify({ query, variables: { login: username, cursor } }),
    });
    if (!res.ok) throw new Error(`GraphQL ${res.status}`);
    const payload = await res.json();
    if (payload.errors || !payload.data?.user) {
      throw new Error(payload.errors?.[0]?.message || "GraphQL repo list failed");
    }
    const conn = payload.data.user.repositories;
    totalCount = conn?.totalCount ?? totalCount;
    nodes.push(...(conn?.nodes || []));
    hasNextPage = Boolean(conn?.pageInfo?.hasNextPage);
    cursor = conn?.pageInfo?.endCursor || null;
  }

  let remaining = 900;
  const allRepos = [];
  for (const n of nodes) {
    const repoUrl = safeHttpUrl(n.url);
    const key = normalizeUrlKey(repoUrl);
    const cached = cache.allByUrl.get(key) || cache.featuredByUrl.get(key);
    const pushedDate = String(n.pushedAt || "").slice(0, 10);
    const commits = n.defaultBranchRef?.target?.history?.totalCount ?? 0;
    const prs = n.pullRequests?.totalCount ?? 0;
    const mergedPrs = n.mergedPrs?.totalCount ?? 0;

    let contributors = null;
    if (
      cached &&
      cached.pushedDate === pushedDate &&
      cached.commits === commits &&
      Array.isArray(cached.contributors) &&
      cached.contributors.length > 0
    ) {
      contributors = cached.contributors;
    } else if (commits > 0 && remaining > 25) {
      const res = await fetchRepoContributorsRest(n.nameWithOwner);
      if (res.remaining !== null) remaining = res.remaining;
      if (res.ok) contributors = res.contributors;
    } else if (commits === 0) {
      contributors = [];
    }

    allRepos.push({
      name: String(n.name),
      fullName: String(n.nameWithOwner),
      repoUrl,
      homepageUrl: safeHttpUrl(n.homepageUrl || ""),
      language: n.primaryLanguage?.name ? String(n.primaryLanguage.name) : null,
      stars: Number(n.stargazerCount || 0),
      isFork: Boolean(n.isFork),
      pushedDate,
      prs,
      mergedPrs,
      commits,
      contributors: contributors ?? cached?.contributors ?? [],
    });
  }

  return { totalCount: Math.max(totalCount, allRepos.length), allRepos };
}

async function fetchAllReposRest(username, cache) {
  const rawRepos = [];
  let remaining = null;

  for (let page = 1; page <= 20; page += 1) {
    const res = await gh(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&type=owner&sort=pushed&page=${page}`
    );
    if (res.remaining !== null) remaining = res.remaining;
    if (!res.ok || !Array.isArray(res.data)) {
      if (page === 1 && cache.allList.length > 0) {
        console.warn(`REST repo list returned ${res.status}; reusing ${cache.allList.length} cached repos.`);
        return { totalCount: cache.totals?.publicRepos ?? cache.allList.length, allRepos: cache.allList };
      }
      throw new Error(`REST repo list failed (${res.status})`);
    }
    rawRepos.push(...res.data.filter((r) => !r.private));
    if (res.data.length < 100) break;
  }

  const allRepos = [];
  for (const r of rawRepos) {
    const repoUrl = safeHttpUrl(r.html_url);
    const key = normalizeUrlKey(repoUrl);
    const cached = cache.allByUrl.get(key) || cache.featuredByUrl.get(key);
    const pushedDate = String(r.pushed_at || "").slice(0, 10);

    let prs = cached?.prs ?? null;
    let mergedPrs = cached?.mergedPrs ?? null;
    let commits = cached?.commits ?? null;
    let contributors = cached?.contributors ?? null;

    const needsSync = !cached || cached.pushedDate !== pushedDate || commits === null || prs === null;
    if (needsSync && remaining !== null && remaining > 8) {
      const slug = repoSlugFromUrl(repoUrl);
      if (slug) {
        const det = await fetchRepoDetailsRest(slug);
        if (det.remaining !== null) remaining = det.remaining;
        if (det.ok) {
          if (det.prs !== null) prs = det.prs;
          if (det.mergedPrs !== null) mergedPrs = det.mergedPrs;
          if (det.commits !== null) commits = det.commits;
          if (det.contributors !== null) contributors = det.contributors;
        }
      }
    }

    allRepos.push({
      name: String(r.name),
      fullName: String(r.full_name),
      repoUrl,
      homepageUrl: safeHttpUrl(r.homepage || ""),
      language: r.language ? String(r.language) : null,
      stars: Number(r.stargazers_count || 0),
      isFork: Boolean(r.fork),
      pushedDate,
      prs,
      mergedPrs,
      commits,
      contributors: contributors || [],
    });
  }

  return { totalCount: allRepos.length, allRepos };
}

async function fetchAccountTotals(username, publicReposCount, cache) {
  const [userRes, allPrs, mergedPrs, allCommits] = await Promise.all([
    gh(`https://api.github.com/users/${encodeURIComponent(username)}`),
    gh(`https://api.github.com/search/issues?q=is:pr+user:${encodeURIComponent(username)}`),
    gh(`https://api.github.com/search/issues?q=is:pr+is:merged+user:${encodeURIComponent(username)}`),
    gh(`https://api.github.com/search/commits?q=author:${encodeURIComponent(username)}`),
  ]);

  const userPublic = Number(userRes.data?.public_repos ?? 0);
  return {
    publicRepos: Math.max(userPublic, publicReposCount, Number(cache.totals?.publicRepos ?? 0)),
    totalPrs: Number(allPrs.data?.total_count ?? cache.totals?.totalPrs ?? 0),
    mergedPrs: Number(mergedPrs.data?.total_count ?? cache.totals?.mergedPrs ?? 0),
    publicCommits: Number(allCommits.data?.total_count ?? cache.totals?.publicCommits ?? 0),
  };
}

function buildMetricsPillsSvg(totals, theme) {
  const isDark = theme === "dark";
  const pills = [
    { label: `Public Repos: ${totals.publicRepos}`, bg: isDark ? "#115E59" : "#115E59", x: 0, w: 138 },
    { label: `Pull Requests: ${totals.totalPrs}`, bg: isDark ? "#0F766E" : "#0F766E", x: 148, w: 146 },
    { label: `Merged PRs: ${totals.mergedPrs}`, bg: isDark ? "#0E7490" : "#0E7490", x: 304, w: 132 },
    { label: `Public Commits: ${totals.publicCommits}`, bg: isDark ? "#0D9488" : "#0D9488", x: 446, w: 166 },
  ];
  const W = 614;
  const H = 28;

  const nodes = pills
    .map(
      (p) => `<g>
    <rect x="${p.x}" y="1" width="${p.w}" height="26" rx="6" fill="${p.bg}" />
    <text x="${p.x + p.w / 2}" y="18" text-anchor="middle" class="pill">${escapeXml(p.label)}</text>
  </g>`
    )
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Public Repos: ${totals.publicRepos}, Pull Requests: ${totals.totalPrs}, Merged PRs: ${totals.mergedPrs}, Public Commits: ${totals.publicCommits}">
  <style>
    .pill { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; font-size: 12px; font-weight: 700; fill: #FFFFFF; }
  </style>
  ${nodes}
</svg>
`;
}

async function main() {
  const username = process.env.GH_USERNAME || "Sejalsoni30";
  const token = process.env.GITHUB_TOKEN || "";
  const missions = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "missions.json"), "utf8"));
  const cache = readCache();

  let repoCollection;
  if (token) {
    try {
      repoCollection = await fetchAllReposGraphQL(username, token, cache);
    } catch (err) {
      console.warn(`GraphQL repo sync failed, falling back to REST: ${err.message}`);
      repoCollection = await fetchAllReposRest(username, cache);
    }
  } else {
    repoCollection = await fetchAllReposRest(username, cache);
  }

  const totals = await fetchAccountTotals(username, repoCollection.totalCount, cache);

  const byKey = new Map();
  for (const r of repoCollection.allRepos) {
    byKey.set(normalizeUrlKey(r.repoUrl), r);
  }

  // Enrich the 4 featured projects (fallback cleanly to per-repo REST or cached data)
  const featuredRepos = [];
  for (const m of missions) {
    const url = safeHttpUrl(m.repoUrl);
    const key = normalizeUrlKey(url);
    const matched = byKey.get(key);
    const cachedFeat = cache.featuredByUrl.get(key);

    let prs = matched?.prs ?? cachedFeat?.prs ?? null;
    let mergedPrs = matched?.mergedPrs ?? cachedFeat?.mergedPrs ?? null;
    let commits = matched?.commits ?? cachedFeat?.commits ?? null;
    let contributors = matched?.contributors?.length ? matched.contributors : (cachedFeat?.contributors || []);

    if (prs === null || commits === null || contributors.length === 0) {
      const slug = repoSlugFromUrl(url);
      if (slug) {
        const det = await fetchRepoDetailsRest(slug);
        if (det.ok) {
          if (det.prs !== null) prs = det.prs;
          if (det.mergedPrs !== null) mergedPrs = det.mergedPrs;
          if (det.commits !== null) commits = det.commits;
          if (det.contributors !== null) contributors = det.contributors;
        }
      }
    }

    featuredRepos.push({
      name: m.name,
      repoUrl: url,
      prs: prs ?? 0,
      mergedPrs: mergedPrs ?? 0,
      commits: commits ?? 0,
      contributors,
    });
  }

  const out = {
    username,
    totals,
    repos: featuredRepos,
    allRepos: repoCollection.allRepos,
  };

  fs.mkdirSync(path.join(ROOT, "data"), { recursive: true });
  fs.writeFileSync(
    path.join(ROOT, "data", "repo-metrics.json"),
    `${JSON.stringify(out, null, 2)}\n`,
    "utf8"
  );

  const assetsDir = path.join(ROOT, "assets");
  fs.mkdirSync(assetsDir, { recursive: true });
  fs.writeFileSync(path.join(assetsDir, "pr-pills-dark.svg"), buildMetricsPillsSvg(totals, "dark"), "utf8");
  fs.writeFileSync(path.join(assetsDir, "pr-pills-light.svg"), buildMetricsPillsSvg(totals, "light"), "utf8");

  console.log(
    `Generated repo metrics: Repos=${totals.publicRepos} (listed=${repoCollection.allRepos.length}), PRs=${totals.totalPrs}, Merged=${totals.mergedPrs}, Commits=${totals.publicCommits}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
