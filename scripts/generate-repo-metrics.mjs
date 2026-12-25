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
  return { ok: res.ok, status: res.status, headers: res.headers, data: res.ok ? await res.json() : null };
}

function repoSlugFromUrl(repoUrl) {
  const m = /github\.com\/([^/]+\/[^/]+?)(?:\.git)?\/?$/.exec(String(repoUrl || ""));
  return m ? m[1] : "";
}

async function fetchRepoMetrics(mission) {
  const slug = repoSlugFromUrl(mission.repoUrl);
  if (!slug) {
    return {
      name: mission.name,
      repoUrl: safeHttpUrl(mission.repoUrl),
      prs: 0,
      mergedPrs: 0,
      commits: 0,
      contributors: [],
    };
  }

  const [pullsOpen, pullsClosed, contrib, commitsHead] = await Promise.all([
    gh(`https://api.github.com/repos/${slug}/pulls?state=open&per_page=100`),
    gh(`https://api.github.com/repos/${slug}/pulls?state=closed&per_page=100`),
    gh(`https://api.github.com/repos/${slug}/contributors?per_page=10&anon=0`),
    gh(`https://api.github.com/repos/${slug}/commits?per_page=1`),
  ]);

  const openCount = Array.isArray(pullsOpen.data) ? pullsOpen.data.length : 0;
  const closedList = Array.isArray(pullsClosed.data) ? pullsClosed.data : [];
  const mergedPrs = closedList.filter((p) => Boolean(p.merged_at)).length;
  const prs = openCount + closedList.length;

  let commits = 0;
  const link = commitsHead.headers.get("link") || "";
  const lastMatch = /[?&]page=(\d+)>;\s*rel="last"/.exec(link);
  if (lastMatch) commits = Number(lastMatch[1]);
  else if (Array.isArray(commitsHead.data)) commits = commitsHead.data.length;

  const contributors = Array.isArray(contrib.data)
    ? contrib.data
        .filter((c) => c.login && c.type !== "Bot")
        .slice(0, 4)
        .map((c) => ({
          login: String(c.login),
          contributions: Number(c.contributions) || 0,
        }))
    : [];

  return {
    name: mission.name,
    repoUrl: safeHttpUrl(mission.repoUrl),
    prs,
    mergedPrs,
    commits,
    contributors,
  };
}

async function fetchAccountTotals(username) {
  const [allPrs, mergedPrs, allCommits] = await Promise.all([
    gh(`https://api.github.com/search/issues?q=is:pr+user:${encodeURIComponent(username)}`),
    gh(`https://api.github.com/search/issues?q=is:pr+is:merged+user:${encodeURIComponent(username)}`),
    gh(`https://api.github.com/search/commits?q=author:${encodeURIComponent(username)}`),
  ]);

  return {
    totalPrs: Number(allPrs.data?.total_count ?? 0),
    mergedPrs: Number(mergedPrs.data?.total_count ?? 0),
    publicCommits: Number(allCommits.data?.total_count ?? 0),
  };
}

function buildMetricsPillsSvg(totals, theme) {
  const isDark = theme === "dark";
  const pills = [
    { label: `Pull Requests: ${totals.totalPrs}`, bg: isDark ? "#0F766E" : "#0F766E", x: 0, w: 148 },
    { label: `Merged PRs: ${totals.mergedPrs}`, bg: isDark ? "#0E7490" : "#0E7490", x: 158, w: 132 },
    { label: `Public Commits: ${totals.publicCommits}`, bg: isDark ? "#0D9488" : "#0D9488", x: 300, w: 158 },
  ];
  const W = 460;
  const H = 28;

  const nodes = pills
    .map(
      (p) => `<g>
    <rect x="${p.x}" y="1" width="${p.w}" height="26" rx="6" fill="${p.bg}" />
    <text x="${p.x + p.w / 2}" y="18" text-anchor="middle" class="pill">${escapeXml(p.label)}</text>
  </g>`
    )
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Pull Requests: ${totals.totalPrs}, Merged PRs: ${totals.mergedPrs}, Public Commits: ${totals.publicCommits}">
  <style>
    .pill { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; font-size: 12px; font-weight: 700; fill: #FFFFFF; }
  </style>
  ${nodes}
</svg>
`;
}

async function main() {
  const username = process.env.GH_USERNAME || "Sejalsoni30";
  const missions = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "missions.json"), "utf8"));

  const [totals, repos] = await Promise.all([
    fetchAccountTotals(username),
    Promise.all(missions.map(fetchRepoMetrics)),
  ]);

  const out = {
    username,
    totals,
    repos,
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
    `Generated repo metrics: PRs=${totals.totalPrs}, Merged=${totals.mergedPrs}, Commits=${totals.publicCommits}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
