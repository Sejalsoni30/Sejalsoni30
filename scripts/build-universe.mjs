import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { getDatePartsInTimeZone } from "./lib/svg-utils.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function seededFraction(seedStr) {
  const hash = crypto.createHash("sha256").update(seedStr).digest();
  // Read first 4 bytes as unsigned int [0, 1)
  return hash.readUInt32BE(0) / 0x100000000;
}

export function pickNextUniverseState({ states, previousId, isoDate, forceRare = false, overrideId = "" }) {
  const standard = states.filter((s) => !s.rare);
  const rare = states.find((s) => s.rare) || null;
  if (standard.length < 2) {
    throw new Error("Need at least 2 standard universe states.");
  }

  if (overrideId) {
    const found = states.find((s) => s.id.toLowerCase() === overrideId.toLowerCase());
    if (found) return found;
  }

  // Rare state appears occasionally (~4% daily roll, never two days in a row)
  const roll = seededFraction(`sejal-exe-rare:${isoDate}`);
  if (rare && previousId !== rare.id && (forceRare || roll < 0.04)) {
    return rare;
  }

  // Never repeat yesterday's state
  const candidates = standard.filter((s) => s.id !== previousId);
  const pickRoll = seededFraction(`sejal-exe-state:${isoDate}:${previousId || "init"}`);
  const idx = Math.floor(pickRoll * candidates.length);
  return candidates[idx];
}

function main() {
  const statesPath = path.join(ROOT, "data", "universe-states.json");
  const outPath = path.join(ROOT, "data", "universe-state.json");
  const states = JSON.parse(fs.readFileSync(statesPath, "utf8"));

  let previous = {};
  if (fs.existsSync(outPath)) {
    try {
      previous = JSON.parse(fs.readFileSync(outPath, "utf8"));
    } catch {
      previous = {};
    }
  }

  const timeZone = process.env.UNIVERSE_TZ || "Asia/Kolkata";
  const dateInfo = getDatePartsInTimeZone(new Date(), timeZone);
  const overrideId = (process.env.STATE_OVERRIDE || "").trim();
  const forceRare = process.env.FORCE_RARE === "1";

  // Keep same state if already generated for today unless overridden
  if (!overrideId && !forceRare && previous.date === dateInfo.isoDate && previous.id) {
    console.log(`Universe state already locked for ${dateInfo.isoDate}: ${previous.id}`);
    return;
  }

  const chosen = pickNextUniverseState({
    states,
    previousId: previous.id || "",
    isoDate: dateInfo.isoDate,
    forceRare,
    overrideId,
  });

  const nextState = {
    date: dateInfo.isoDate,
    timeZone,
    previousId: previous.id || null,
    id: chosen.id,
    label: chosen.label,
    mood: chosen.mood,
    accent: chosen.accent,
    secondary: chosen.secondary,
    heroMessage: chosen.heroMessage,
    quote: chosen.quote,
    rare: Boolean(chosen.rare),
  };

  fs.writeFileSync(outPath, `${JSON.stringify(nextState, null, 2)}\n`, "utf8");
  console.log(
    `Universe state for ${nextState.date} [${timeZone}]: ${nextState.id}${nextState.rare ? " (RARE)" : ""} (prev: ${nextState.previousId || "none"})`
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
