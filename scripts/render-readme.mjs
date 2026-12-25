import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { escapeHtml, safeHttpUrl } from "./lib/svg-utils.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const SAFE_USER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;

function replaceMarkerBlock(content, name, inner) {
  const start = `<!-- ${name}:START -->`;
  const end = `<!-- ${name}:END -->`;
  const sIdx = content.indexOf(start);
  const eIdx = content.indexOf(end);
  if (sIdx === -1 || eIdx === -1 || eIdx <= sIdx) {
    throw new Error(`Missing marker block: ${name}`);
  }
  return `${content.slice(0, sIdx)}${start}\n${inner}\n${end}${content.slice(eIdx + end.length)}`;
}

function renderProjectsGridBlock(missions) {
  const cells = missions.map((m, idx) => {
    const slot = idx + 1;
    const repo = escapeHtml(safeHttpUrl(m.repoUrl));
    const demo = safeHttpUrl(m.demoUrl);
    const primaryHref = demo ? escapeHtml(demo) : repo;

    const cardImg = `<a href="${primaryHref}"><picture><source media="(prefers-color-scheme: dark)" srcset="./assets/card-${slot}-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="./assets/card-${slot}-light.svg" /><img src="./assets/card-${slot}-light.svg" width="100%" alt="${escapeHtml(m.name)}: ${escapeHtml(m.description.join(" "))}" /></picture></a>`;
    const repoBtn = `<a href="${repo}"><picture><source media="(prefers-color-scheme: dark)" srcset="./assets/btn-repo-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="./assets/btn-repo-light.svg" /><img src="./assets/btn-repo-light.svg" width="48%" alt="${escapeHtml(m.name)} Repository" /></picture></a>`;
    const demoBtn = demo
      ? `<a href="${escapeHtml(demo)}"><picture><source media="(prefers-color-scheme: dark)" srcset="./assets/btn-demo-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="./assets/btn-demo-light.svg" /><img src="./assets/btn-demo-light.svg" width="48%" alt="${escapeHtml(m.name)} Live Demo" /></picture></a>`
      : "";

    return [
      `    <td width="50%" valign="top">`,
      `      ${cardImg}<br />`,
      `      <div align="center">${repoBtn}&nbsp;${demoBtn}</div>`,
      `    </td>`,
    ].join("\n");
  });

  const rows = [];
  for (let i = 0; i < cells.length; i += 2) {
    rows.push(`  <tr>\n${cells.slice(i, i + 2).join("\n")}\n  </tr>`);
  }

  return [`<table width="100%">`, ...rows, `</table>`].join("\n");
}

function formatContributors(list) {
  const safe = (list || [])
    .filter((c) => SAFE_USER_RE.test(c.login))
    .map((c) => `[@${c.login}](https://github.com/${c.login}) (${Number(c.contributions)})`);
  return safe.length ? safe.join(", ") : "—";
}

function renderRepoMetricsBlock(metrics) {
  const repos = metrics.repos || [];
  const totalRepos = Number(metrics.totals?.publicRepos) || (metrics.allRepos || []).length || 0;
  const totalPrs = Number(metrics.totals?.totalPrs) || 0;
  const mergedPrs = Number(metrics.totals?.mergedPrs) || 0;
  const publicCommits = Number(metrics.totals?.publicCommits) || 0;

  const pillsHtml = `<p><picture><source media="(prefers-color-scheme: dark)" srcset="./assets/pr-pills-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="./assets/pr-pills-light.svg" /><img src="./assets/pr-pills-light.svg" width="614" alt="Public Repos: ${totalRepos}, Pull Requests: ${totalPrs}, Merged PRs: ${mergedPrs}, Public Commits: ${publicCommits}" /></picture></p>`;

  const tableRows = repos.map((r) => {
    const repoUrl = escapeHtml(safeHttpUrl(r.repoUrl));
    return `| [${escapeHtml(r.name)}](${repoUrl}) | ${Number(r.prs)} | ${Number(r.commits)} | ${formatContributors(r.contributors)} |`;
  });

  return [
    pillsHtml,
    ``,
    `| Repository | PRs | Commits | Coordinators / Contributors |`,
    `| :--- | :-: | :-: | :--- |`,
    ...tableRows,
  ].join("\n");
}

function renderAllReposBlock(metrics) {
  const allRepos = metrics.allRepos || [];
  const count = Number(metrics.totals?.publicRepos) || allRepos.length;

  const rows = allRepos.map((r, idx) => {
    const repoUrl = escapeHtml(safeHttpUrl(r.repoUrl));
    const demoUrl = safeHttpUrl(r.homepageUrl);
    const forkTag = r.isFork ? " *(fork)*" : "";
    const liveTag = demoUrl ? ` · [Live ↗](${escapeHtml(demoUrl)})` : "";
    const lang = r.language ? escapeHtml(r.language) : "—";
    const prsCell = r.prs !== null && r.prs !== undefined ? String(Number(r.prs)) : "—";
    const commitsCell = r.commits !== null && r.commits !== undefined ? String(Number(r.commits)) : "—";
    const updated = r.pushedDate ? escapeHtml(r.pushedDate) : "—";

    return `| ${idx + 1} | [${escapeHtml(r.name)}](${repoUrl})${forkTag}${liveTag} | ${lang} | ${Number(r.stars || 0)} | ${prsCell} | ${commitsCell} | ${formatContributors(r.contributors)} | ${updated} |`;
  });

  return [
    `<details>`,
    `  <summary><strong>All Public Repositories (${count}) · Auto-Synced</strong></summary>`,
    `  <br />`,
    ``,
    `| # | Repository | Language | Stars | PRs | Commits | Coordinators / Contributors | Updated |`,
    `| :-: | :--- | :--- | :-: | :-: | :-: | :--- | :-: |`,
    ...rows,
    `</details>`,
  ].join("\n");
}

function main() {
  const readmePath = path.join(ROOT, "README.md");
  const missions = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "missions.json"), "utf8"));
  const repoMetrics = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "repo-metrics.json"), "utf8"));

  let readme = fs.readFileSync(readmePath, "utf8").replace(/^\uFEFF/, "");
  readme = replaceMarkerBlock(readme, "FEATURED-GRID", renderProjectsGridBlock(missions));
  readme = replaceMarkerBlock(readme, "REPO-METRICS", renderRepoMetricsBlock(repoMetrics));
  readme = replaceMarkerBlock(readme, "ALL-REPOS", renderAllReposBlock(repoMetrics));

  fs.writeFileSync(readmePath, readme, "utf8");
  console.log(
    `Rendered clean Bento README (repos=${repoMetrics.totals?.publicRepos}, listed=${repoMetrics.allRepos?.length || 0}, commits=${repoMetrics.totals?.publicCommits}, PRs=${repoMetrics.totals?.totalPrs}).`
  );
}

main();
