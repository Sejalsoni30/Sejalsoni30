import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { escapeHtml, safeHttpUrl } from "./lib/svg-utils.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const REPO_SLUG = "Sejalsoni30/Sejalsoni30";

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
  const title = `[Guess the Bug] Puzzle #${puzzleId}: ${choice}`;
  const body = `My answer for Puzzle #${puzzleId}: ${choice}\n\nJust click "Create" — a GitHub Action checks it, replies, closes this issue, and updates the leaderboard automatically.`;
  const params = new URLSearchParams({
    labels: "bug-game",
    title,
    body,
  });
  return `https://github.com/${REPO_SLUG}/issues/new?${params.toString()}`;
}

function renderProjectsBlock(projectsState) {
  const selected = projectsState.selected || [];
  const cells = selected.map((proj, idx) => {
    const slot = idx + 1;
    const repoUrl = escapeHtml(safeHttpUrl(proj.htmlUrl));
    const demoUrl = safeHttpUrl(proj.homepage);
    const stars = proj.stars > 0 ? ` · ${proj.stars}★` : "";
    const links = demoUrl
      ? `<a href="${escapeHtml(demoUrl)}">Live Demo ↗</a> · <a href="${repoUrl}">Source ↗</a>`
      : `<a href="${repoUrl}">Source ↗</a>`;
    return [
      `    <td width="33%" valign="top">`,
      `      <a href="${repoUrl}"><picture><source media="(prefers-color-scheme: dark)" srcset="./assets/project-${slot}-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="./assets/project-${slot}-light.svg" /><img src="./assets/project-${slot}-dark.svg" width="100%" alt="${escapeHtml(proj.name)}" /></picture></a>`,
      `      <p><sub>${escapeHtml(proj.description)}</sub></p>`,
      `      <p><sub><code>${escapeHtml(proj.language)}</code>${stars}<br />${links}</sub></p>`,
      `    </td>`,
    ].join("\n");
  });

  const latest = projectsState.latestPushed;
  const latestNote = latest
    ? `Latest push: <a href="${escapeHtml(safeHttpUrl(latest.htmlUrl))}"><strong>${escapeHtml(latest.name)}</strong></a> (<code>${escapeHtml(latest.language)}</code>, ${escapeHtml(latest.pushedDate)}) · `
    : "";

  return [
    `<table width="100%">`,
    `  <tr>`,
    cells.join("\n"),
    `  </tr>`,
    `</table>`,
    `<p align="right"><sub>${latestNote}Rotates weekly (${escapeHtml(projectsState.week)}) across ${Number(projectsState.poolSize) || selected.length} real deployed repos</sub></p>`,
  ].join("\n");
}

function renderGameBlock(puzzles, gameState) {
  const puzzleId = Number(gameState.currentPuzzleId) || 1;
  const puzzle = puzzles.find((p) => p.id === puzzleId) || puzzles[0];

  const optionButtons = ["A", "B", "C"].map((letter) => {
    const href = escapeHtml(buildIssueUrl(puzzle.id, letter));
    return `<a href="${href}"><strong>[ Answer ${letter} ]</strong></a>`;
  });

  const optionLines = ["A", "B", "C"]
    .map((letter) => `- **${letter}.** ${puzzle.options[letter]}`)
    .join("\n");

  const SAFE_USER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
  const boardEntries = Object.entries(gameState.leaderboard || {})
    .filter(([user, score]) => SAFE_USER_RE.test(user) && Number(score) > 0)
    .sort((a, b) => Number(b[1]) - Number(a[1]) || a[0].localeCompare(b[0]))
    .slice(0, 10);

  const leaderboardTable =
    boardEntries.length > 0
      ? [
          `| # | Player | Score |`,
          `| :-: | :--- | :-: |`,
          ...boardEntries.map(
            ([user, score], i) =>
              `| ${i + 1} | [@${user}](https://github.com/${user}) | ${Number(score)} |`
          ),
        ].join("\n")
      : `_No solvers yet — be the first to claim #1 on the leaderboard!_`;

  const lastSolver = gameState.lastActivity ? ` · Last: ${escapeHtml(gameState.lastActivity)}` : "";

  return [
    `**Puzzle #${puzzle.id} of ${puzzles.length}: ${puzzle.title}**`,
    ``,
    "```ts",
    puzzle.code,
    "```",
    ``,
    optionLines,
    ``,
    `<p>Click an option to open a pre-filled GitHub issue — a bot grades it, replies, closes the issue, and loads the next puzzle:</p>`,
    `<p>${optionButtons.join(" &nbsp;&nbsp; ")}</p>`,
    ``,
    `<details>`,
    `  <summary><strong>Top 10 Leaderboard</strong> (${Number(gameState.totalSolved) || 0} solved${lastSolver})</summary>`,
    `  <br />`,
    ``,
    leaderboardTable,
    ``,
    `</details>`,
  ].join("\n");
}

function main() {
  const readmePath = path.join(ROOT, "README.md");
  const projectsState = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "projects-state.json"), "utf8"));
  const puzzles = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "puzzles.json"), "utf8"));
  const gameState = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "game-state.json"), "utf8"));

  let readme = fs.readFileSync(readmePath, "utf8").replace(/^\uFEFF/, "");
  readme = replaceMarkerBlock(readme, "ROTATING-PROJECTS", renderProjectsBlock(projectsState));
  readme = replaceMarkerBlock(readme, "BUG-GAME", renderGameBlock(puzzles, gameState));

  fs.writeFileSync(readmePath, readme, "utf8");
  console.log(`README.md rendered (Puzzle #${gameState.currentPuzzleId}, Week ${projectsState.week}).`);
}

main();
