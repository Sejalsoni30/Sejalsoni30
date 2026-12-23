export function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function safeHttpUrl(url) {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
    return "";
  } catch {
    return "";
  }
}

export function truncate(text, max = 90) {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

export function getDatePartsInTimeZone(date = new Date(), timeZone = "Asia/Kolkata") {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = fmt.formatToParts(date);
  const get = (type) => Number(parts.find((p) => p.type === type)?.value || 0);
  const year = get("year");
  const month = get("month");
  const day = get("day");
  const isoDate = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const dayEpoch = Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
  return { year, month, day, isoDate, dayEpoch };
}

export function getIsoWeekKey(date = new Date(), timeZone = "Asia/Kolkata") {
  const { year, month, day } = getDatePartsInTimeZone(date, timeZone);
  const d = new Date(Date.UTC(year, month - 1, day));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const weekYear = d.getUTCFullYear();
  const yearStart = new Date(Date.UTC(weekYear, 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86_400_000 + 1) / 7);
  // Absolute monotonic week index so rotations stay smooth across year boundaries
  const epochMondayMs = Date.UTC(2026, 0, 5); // Monday 2026-01-05
  const currentMondayMs = Date.UTC(year, month - 1, day - (dayNum - 1));
  const weekIndex = Math.floor((currentMondayMs - epochMondayMs) / (7 * 86_400_000));
  return {
    weekYear,
    weekNo,
    label: `${weekYear}-W${String(weekNo).padStart(2, "0")}`,
    weekIndex,
  };
}

export const PALETTE = {
  dark: {
    bg: "#0F172A",
    surface: "#161B22",
    surfaceAlt: "#111827",
    border: "#30363D",
    text: "#E6EDF3",
    muted: "#94A3B8",
    blue: "#38BDF8",
    cyan: "#22D3EE",
    purple: "#A855F7",
    pink: "#F472B6",
    green: "#34D399",
    amber: "#FBBF24",
    chipBg: "#1E293B",
  },
  light: {
    bg: "#FFFFFF",
    surface: "#F8FAFC",
    surfaceAlt: "#F1F5F9",
    border: "#CBD5E1",
    text: "#0F172A",
    muted: "#475569",
    blue: "#0284C7",
    cyan: "#0891B2",
    purple: "#7C3AED",
    pink: "#DB2777",
    green: "#059669",
    amber: "#D97706",
    chipBg: "#E2E8F0",
  },
};
