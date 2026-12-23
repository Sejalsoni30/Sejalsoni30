import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const USERNAME_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const GUESS_TITLE_RE = /^\[Guess the Bug\]\s*Puzzle\s*#(\d{1,3})\s*:\s*([ABC])\b/i;
const GUESS_BODY_RE = /answer\s*:\s*([ABC])\b/i;

function isValidUsername(login) {
  return typeof login === "string" && USERNAME_RE.test(login);
}

function parseGuess(title, body, maxPuzzleId) {
  const safeTitle = String(title ?? "").slice(0, 200).trim();
  const titleMatch = GUESS_TITLE_RE.exec(safeTitle);
  if (titleMatch) {
    const puzzleId = Number(titleMatch[1]);
    const choice = titleMatch[2].toUpperCase();
    if (Number.isInteger(puzzleId) && puzzleId >= 1 && puzzleId <= maxPuzzleId) {
      return { puzzleId, choice };
    }
  }

  // Fallback: puzzle id in title + "Answer: A/B/C" in body
  const idMatch = /^\[Guess the Bug\]\s*Puzzle\s*#(\d{1,3})\b/i.exec(safeTitle);
  const safeBody = String(body ?? "").slice(0, 500);
  const bodyMatch = GUESS_BODY_RE.exec(safeBody);
  if (idMatch && bodyMatch) {
    const puzzleId = Number(idMatch[1]);
    const choice = bodyMatch[1].toUpperCase();
    if (Number.isInteger(puzzleId) && puzzleId >= 1 && puzzleId <= maxPuzzleId) {
      return { puzzleId, choice };
    }
  }
  return null;
}

export function evaluateSubmission({ event, puzzles, state, nowIso = new Date().toISOString() }) {
  const issue = event?.issue;
  if (!issue || issue.pull_request) {
    return { action: "ignore", reason: "Not a standard issue" };
  }
  if (event?.sender?.type === "Bot" || issue.user?.type === "Bot") {
    return { action: "ignore", reason: "Sender is a bot" };
  }

  const issueNumber = Number(issue.number);
  if (!Number.isInteger(issueNumber) || issueNumber <= 0) {
    return { action: "ignore", reason: "Invalid issue number" };
  }

  const labels = Array.isArray(issue.labels)
    ? issue.labels.map((l) => String(l?.name || "").toLowerCase())
    : [];
  const title = String(issue.title ?? "");
  const isGameIssue =
    labels.includes("bug-game") || /^\[Guess the Bug\]/i.test(title.trim());
  if (!isGameIssue) {
    return { action: "ignore", reason: "Not a Guess the Bug issue" };
  }

  const rawLogin = String(issue.user?.login ?? "");
  if (!isValidUsername(rawLogin)) {
    return {
      action: "reply_and_close",
      issueNumber,
      stateChanged: false,
      comment: "Thanks for trying **Guess the Bug**, but I couldn't validate your GitHub handle. Closing this issue.",
    };
  }

  const currentPuzzleId = Number(state.currentPuzzleId) || 1;
  const guess = parseGuess(title, issue.body, puzzles.length);
  if (!guess) {
    return {
      action: "reply_and_close",
      issueNumber,
      stateChanged: false,
      comment: [
        `Hey @${rawLogin}! I couldn't parse your guess.`,
        ``,
        `Please use the pre-filled **A / B / C** links on the profile README for **Puzzle #${currentPuzzleId}**, or title your issue:`,
        `\`[Guess the Bug] Puzzle #${currentPuzzleId}: A\``,
      ].join("\n"),
    };
  }

  const puzzle = puzzles.find((p) => p.id === guess.puzzleId);
  if (!puzzle) {
    return {
      action: "reply_and_close",
      issueNumber,
      stateChanged: false,
      comment: `Hey @${rawLogin}! Puzzle #${guess.puzzleId} doesn't exist. The active puzzle is **#${currentPuzzleId}**.`,
    };
  }

  if (guess.puzzleId !== currentPuzzleId) {
    return {
      action: "reply_and_close",
      issueNumber,
      stateChanged: false,
      comment: [
        `Hey @${rawLogin}! Someone already cracked **Puzzle #${guess.puzzleId}** (*${puzzle.title}*).`,
        ``,
        `The active challenge is now **Puzzle #${currentPuzzleId}** — head back to the profile README and give it a shot!`,
      ].join("\n"),
    };
  }

  if (guess.choice !== puzzle.answer) {
    return {
      action: "reply_and_close",
      issueNumber,
      stateChanged: false,
      comment: [
        `Nice try, @${rawLogin}! **Option ${guess.choice}** isn't the bug in **Puzzle #${puzzle.id}** (*${puzzle.title}*).`,
        ``,
        `No points deducted — head back to the profile README and try another option!`,
      ].join("\n"),
    };
  }

  // First valid solver wins the puzzle, gets +1, and advances the game!
  const nextPuzzleId = (currentPuzzleId % puzzles.length) + 1;
  const nextLeaderboard = { ...(state.leaderboard || {}) };
  nextLeaderboard[rawLogin] = (Number(nextLeaderboard[rawLogin]) || 0) + 1;

  const solvedEntry = {
    puzzleId: puzzle.id,
    solver: rawLogin,
    solvedAt: nowIso.slice(0, 10),
    issueNumber,
  };
  const solvedPuzzles = [...(Array.isArray(state.solvedPuzzles) ? state.solvedPuzzles : []), solvedEntry].slice(-50);

  const nextState = {
    currentPuzzleId: nextPuzzleId,
    totalSolved: (Number(state.totalSolved) || 0) + 1,
    solvedPuzzles,
    leaderboard: nextLeaderboard,
    lastActivity: `${rawLogin} solved #${puzzle.id} on ${nowIso.slice(0, 10)}`,
  };

  return {
    action: "reply_and_close",
    issueNumber,
    stateChanged: true,
    nextState,
    comment: [
      `Spot on, @${rawLogin}! **Option ${puzzle.answer}** is correct for **Puzzle #${puzzle.id}** (*${puzzle.title}*).`,
      ``,
      `> **Why:** ${puzzle.explanation}`,
      ``,
      `You earned **+1 point** (total: **${nextLeaderboard[rawLogin]}**).`,
      `**Puzzle #${nextPuzzleId}** is now live on the profile README!`,
    ].join("\n"),
  };
}

async function githubRequest(endpoint, token, options = {}) {
  const res = await fetch(`https://api.github.com${endpoint}`, {
    ...options,
    headers: {
      "User-Agent": "Sejalsoni30-bug-game-bot",
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status} on ${endpoint}: ${await res.text()}`);
  }
  return res.json();
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath || !fs.existsSync(eventPath)) {
    throw new Error("GITHUB_EVENT_PATH is missing or does not exist.");
  }

  const event = JSON.parse(fs.readFileSync(eventPath, "utf8"));
  const puzzles = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "puzzles.json"), "utf8"));
  const statePath = path.join(ROOT, "data", "game-state.json");
  const state = JSON.parse(fs.readFileSync(statePath, "utf8"));

  const result = evaluateSubmission({ event, puzzles, state });
  console.log(`Decision: ${result.action}${result.reason ? ` (${result.reason})` : ""}`);

  if (result.action === "ignore") return;

  if (result.stateChanged && !dryRun) {
    fs.writeFileSync(statePath, `${JSON.stringify(result.nextState, null, 2)}\n`, "utf8");
  }

  if (dryRun) {
    console.log("--- DRY RUN COMMENT ---");
    console.log(result.comment);
    if (result.stateChanged) {
      console.log("--- DRY RUN NEXT STATE ---");
      console.log(JSON.stringify(result.nextState, null, 2));
    }
    return;
  }

  const repo = process.env.GITHUB_REPOSITORY || "";
  const token = process.env.GITHUB_TOKEN || "";
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo) || !token) {
    throw new Error("Missing or invalid GITHUB_REPOSITORY / GITHUB_TOKEN.");
  }

  await githubRequest(`/repos/${repo}/issues/${result.issueNumber}/comments`, token, {
    method: "POST",
    body: JSON.stringify({ body: result.comment }),
  });

  await githubRequest(`/repos/${repo}/issues/${result.issueNumber}`, token, {
    method: "PATCH",
    body: JSON.stringify({ state: "closed", state_reason: "completed" }),
  });

  console.log(`Replied and closed issue #${result.issueNumber}.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
