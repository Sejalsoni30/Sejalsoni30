import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { escapeHtml, safeHttpUrl } from "./lib/svg-utils.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const REPO_SLUG = "Sejalsoni30/Sejalsoni30";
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

function buildIssueUrl(puzzleId, choice) {
  const title = `[Beat the AI] Puzzle #${puzzleId}: ${choice}`;
  const body = `Answer: ${choice}\n\nClick "Create" — a GitHub Action verifies your answer, replies, closes this issue, and updates the leaderboard automatically.`;
  const params = new URLSearchParams({
    labels: "beat-the-ai",
    title,
    body,
  });
  return `https://github.com/${REPO_SLUG}/issues/new?${params.toString()}`;
}

function renderProjectsGridBlock(missions) {
  const cells = missions.map((m, idx) => {
    const slot = idx + 1;
    const repo = escapeHtml(safeHttpUrl(m.repoUrl));
    const demo = safeHttpUrl(m.demoUrl);
    const primaryHref = demo ? escapeHtml(demo) : repo;

    const cardImg = `<a href="${primaryHref}"><picture><source media="(prefers-color-scheme: dark)" srcset="./assets/card-${slot}-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="./assets/card-${slot}-light.svg" /><img src="./assets/card-${slot}-light.svg" width="100%" alt="${escapeHtml(m.name)}: ${escapeHtml(m.description.join(" "))}" /></picture></a>`;
    const repoBtn = `<a href="${repo}"><picture><source media="(prefers-color-scheme: dark)" srcset="./assets/btn-repo-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="./assets/btn-repo-light.svg" /><img src="./assets/btn-repo-light.svg" width="48%" alt="${escapeHtml(m.name)} GitHub Repository" /></picture></a>`;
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

function renderGameBlock(puzzles, gameState) {
  const puzzleId = Number(gameState.currentPuzzleId) || 1;
  const puzzle = puzzles.find((p) => p.id === puzzleId) || puzzles[0];

  const optionLines = ["A", "B", "C"]
    .map((letter) => `- **${letter}.** ${puzzle.options[letter]}`)
    .join("\n");

  const optionButtons = ["A", "B", "C"].map((letter) => {
    const href = escapeHtml(buildIssueUrl(puzzle.id, letter));
    return `<a href="${href}"><strong>[ Answer ${letter} ]</strong></a>`;
  });

  const boardEntries = Object.entries(gameState.leaderboard || {})
    .filter(([user, score]) => SAFE_USER_RE.test(user) && Number(score) > 0)
    .sort((a, b) => Number(b[1]) - Number(a[1]) || a[0].localeCompare(b[0]))
    .slice(0, 10);

  const leaderboardTable =
    boardEntries.length > 0
      ? [
          `| Rank | Challenger | Score |`,
          `| :-: | :--- | :-: |`,
          ...boardEntries.map(
            ([user, score], i) =>
              `| ${i + 1} | [@${user}](https://github.com/${user}) | ${Number(score)} |`
          ),
        ].join("\n")
      : `_No challengers yet — solve Puzzle #${puzzle.id} to claim #1._`;

  const last = gameState.lastActivity ? ` · Last: ${escapeHtml(gameState.lastActivity)}` : "";

  return [
    `**Challenge #${puzzle.id} / ${puzzles.length} — ${puzzle.title}**`,
    ``,
    "```ts",
    puzzle.code,
    "```",
    ``,
    optionLines,
    ``,
    `<p>Click an answer to open a pre-filled GitHub issue — a workflow checks it, replies, closes the issue, and updates the leaderboard:</p>`,
    `<p>${optionButtons.join(" &nbsp;&nbsp; ")}</p>`,
    ``,
    leaderboardTable,
    ``,
    `<sub>${Number(gameState.totalSolved) || 0} cleared${last}</sub>`,
  ].join("\n");
}

function renderStateLineBlock(state) {
  const rareTag = state.rare ? " · <strong>RARE SIGNAL</strong>" : "";
  return `<sub><strong>Daily Universe State:</strong> <code>${escapeHtml(state.id)}</code> — ${escapeHtml(state.mood)}${rareTag} · <em>"${escapeHtml(state.quote)}"</em></sub>`;
}

function renderSignalLinksBlock(signalState) {
  const latest = signalState.latest || [];
  if (latest.length === 0) {
    return `<sub>Recent public activity syncs daily via GitHub Actions.</sub>`;
  }
  const items = latest.map((r) => {
    const repo = escapeHtml(safeHttpUrl(r.htmlUrl));
    const demo = safeHttpUrl(r.homepage);
    const live = demo ? ` (<a href="${escapeHtml(demo)}">live ↗</a>)` : "";
    return `<a href="${repo}"><code>${escapeHtml(r.fullName)}</code></a>${live} · ${escapeHtml(r.pushedDate)}`;
  });
  return `<sub><strong>Recent public pushes:</strong> ${items.join(" &nbsp;|&nbsp; ")}</sub>`;
}

function main() {
  const readmePath = path.join(ROOT, "README.md");
  const state = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "universe-state.json"), "utf8"));
  const missions = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "missions.json"), "utf8"));
  const puzzles = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "puzzles.json"), "utf8"));
  const gameState = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "game-state.json"), "utf8"));
  const signalState = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "signal-state.json"), "utf8"));

  let readme = fs.readFileSync(readmePath, "utf8").replace(/^\uFEFF/, "");
  readme = replaceMarkerBlock(readme, "FEATURED-GRID", renderProjectsGridBlock(missions));
  readme = replaceMarkerBlock(readme, "BEAT-THE-AI", renderGameBlock(puzzles, gameState));
  readme = replaceMarkerBlock(readme, "UNIVERSE-STATE", renderStateLineBlock(state));
  readme = replaceMarkerBlock(readme, "LIVE-SIGNAL", renderSignalLinksBlock(signalState));

  fs.writeFileSync(readmePath, readme, "utf8");
  console.log(`Rendered clean Bento README (state=${state.id}, puzzle=#${gameState.currentPuzzleId}).`);
}

main();
