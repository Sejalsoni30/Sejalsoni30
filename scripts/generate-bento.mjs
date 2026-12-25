import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { escapeXml, getDatePartsInTimeZone, safeHttpUrl, truncate } from "./lib/svg-utils.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function buildHeaderCardSvg(state, theme) {
  const isDark = theme === "dark";
  const bg = isDark ? "#0D1117" : "#FFFFFF";
  const border = isDark ? "#30363D" : "#D0D7DE";
  const titleCol = isDark ? "#F0F6FC" : "#111827";
  const subCol = isDark ? "#94A3B8" : "#4B5563";
  const badgeBg = isDark ? "#132A2E" : "#CCFBF1";
  const badgeBorder = isDark ? "#0F766E" : "#5EEAD4";
  const badgeTxt = isDark ? "#2DD4BF" : "#0F766E";
  const logoRing = isDark ? "#1E293B" : "#E2E8F0";
  const logoBg = isDark ? "#0F172A" : "#F8FAFC";

  const W = 900;
  const H = 138;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sejal Soni — Full-Stack &amp; AI Developer">
  <defs>
    <linearGradient id="sGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0F766E" />
      <stop offset="55%" stop-color="#0891B2" />
      <stop offset="100%" stop-color="#3B82F6" />
    </linearGradient>
    <linearGradient id="topAccent" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#0D9488" />
      <stop offset="50%" stop-color="#06B6D4" />
      <stop offset="100%" stop-color="#6366F1" />
    </linearGradient>
    <clipPath id="hcClip"><rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="14" /></clipPath>
  </defs>
  <style>
    .sans { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .name { font-size: 32px; font-weight: 800; fill: ${titleCol}; letter-spacing: -0.3px; }
    .sub { font-size: 14.5px; font-weight: 500; fill: ${subCol}; }
    .pill { font-size: 11px; font-weight: 700; fill: ${badgeTxt}; letter-spacing: 0.4px; }
    .pulse { animation: ping 2.4s ease-in-out infinite; }
    @keyframes ping { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
    @media (prefers-reduced-motion: reduce) { .pulse { animation: none; } }
  </style>
  <g clip-path="url(#hcClip)">
    <rect x="0" y="0" width="${W}" height="${H}" fill="${bg}" />
    <rect x="0" y="0" width="${W}" height="3.5" fill="url(#topAccent)" />

    <!-- Geometric S-Monogram Emblem -->
    <circle cx="72" cy="70" r="44" fill="${logoBg}" stroke="${logoRing}" stroke-width="2" />
    <polygon points="72,34 103,52 103,88 72,106 41,88 41,52" fill="none" stroke="url(#sGrad)" stroke-width="3.5" stroke-linejoin="round" />
    <path d="M 84 55 L 64 55 L 57 62 L 64 69 L 80 69 L 87 76 L 80 84 L 58 84" fill="none" stroke="url(#sGrad)" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round" />

    <!-- Identity Text -->
    <text x="138" y="61" class="sans name">Sejal Soni</text>
    <text x="138" y="88" class="sans sub">AI &amp; GenAI Builder  ·  Full-Stack Developer (TypeScript, MERN, Google Gemini)  ·  Balaghat, India</text>

    <!-- Live Daily Mode Pill (top right) -->
    <rect x="${W - 242}" y="22" width="218" height="26" rx="13" fill="${badgeBg}" stroke="${badgeBorder}" stroke-width="1" />
    <circle cx="${W - 226}" cy="35" r="4" fill="${badgeTxt}" class="pulse" />
    <text x="${W - 127}" y="39" text-anchor="middle" class="mono pill">MODE: ${escapeXml(state.label)}</text>

    <!-- Status Line -->
    <text x="138" y="114" class="mono sub" style="font-size:11.5px;">B.Tech CSE Graduate · &quot;${escapeXml(state.quote)}&quot;</text>
  </g>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="14" fill="none" stroke="${border}" stroke-width="1.5" />
</svg>
`;
}

function buildBuildingBannerSvg(latestRepo, state, dateInfo, theme) {
  const isDark = theme === "dark";
  const bg = isDark ? "#0D2424" : "#ECFDF5";
  const border = isDark ? "#115E59" : "#A7F3D0";
  const accent = isDark ? "#2DD4BF" : "#0F766E";
  const text = isDark ? "#E6EDF3" : "#1F2937";
  const muted = isDark ? "#94A3B8" : "#4B5563";
  const W = 900;
  const H = 64;

  const repoLine = latestRepo
    ? `${latestRepo.fullName} (${latestRepo.language}) · ${state.mood} — ${state.quote}`
    : state.heroMessage;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Currently Building: ${escapeXml(repoLine)}">
  <style>
    .sans { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .lbl { font-size: 13.5px; font-weight: 800; fill: ${accent}; }
    .msg { font-size: 13px; font-weight: 500; fill: ${text}; }
    .dt { font-size: 11px; fill: ${muted}; }
    .pulse { animation: ping 2.2s ease-in-out infinite; }
    @keyframes ping { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
    @media (prefers-reduced-motion: reduce) { .pulse { animation: none; } }
  </style>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="12" fill="${bg}" stroke="${border}" stroke-width="1.5" />
  <circle cx="24" cy="32" r="4.5" fill="${accent}" class="pulse" />
  <text x="38" y="36" class="sans">
    <tspan class="lbl">Currently Building: </tspan>
    <tspan class="msg">${escapeXml(truncate(repoLine, 82))}</tspan>
  </text>
  <text x="${W - 18}" y="36" text-anchor="end" class="mono dt">${escapeXml(dateInfo.isoDate)}</text>
</svg>
`;
}

function buildProjectCardSvg(proj, index, theme) {
  const isDark = theme === "dark";
  const bg = isDark ? "#161B22" : "#FFFFFF";
  const border = proj.featured
    ? (isDark ? "#0D9488" : "#0F766E")
    : (isDark ? "#30363D" : "#D0D7DE");
  const titleCol = isDark ? "#F0F6FC" : "#111827";
  const descCol = isDark ? "#94A3B8" : "#4B5563";
  const tagBg = isDark ? "#112830" : "#EFF6FF";
  const tagBorder = isDark ? "#164E63" : "#BFDBFE";
  const tagTxt = isDark ? "#38BDF8" : "#0369A1";
  const featBg = isDark ? "#0F2E2B" : "#ECFDF5";
  const featBorder = isDark ? "#14B8A6" : "#6EE7B7";
  const featTxt = isDark ? "#2DD4BF" : "#047857";
  const topStripe = isDark ? proj.accentDark : proj.accent;

  const W = 438;
  const H = 176;

  // Render clean pill tags horizontally
  let tagX = 22;
  const tagNodes = proj.tags
    .map((t) => {
      const tw = Math.max(56, t.length * 7.2 + 20);
      const node = `<g>
      <rect x="${tagX}" y="132" width="${tw}" height="24" rx="6" fill="${tagBg}" stroke="${tagBorder}" stroke-width="1" />
      <text x="${tagX + tw / 2}" y="148" text-anchor="middle" class="mono tag">${escapeXml(t)}</text>
    </g>`;
      tagX += tw + 8;
      return node;
    })
    .join("\n    ");

  const titleY = proj.featured ? 74 : 52;
  const descY0 = proj.featured ? 98 : 80;

  const featuredPill = proj.featured
    ? `<rect x="22" y="22" width="76" height="22" rx="11" fill="${featBg}" stroke="${featBorder}" stroke-width="1" />
    <text x="60" y="37" text-anchor="middle" class="sans feat">Featured</text>`
    : `<rect x="22" y="20" width="72" height="18" rx="4" fill="${tagBg}" />
    <text x="58" y="33" text-anchor="middle" class="mono code">${escapeXml(proj.code)}</text>`;

  // Shift non-featured title below mini code pill cleanly
  const adjTitleY = proj.featured ? 72 : 66;
  const adjDescY0 = proj.featured ? 96 : 92;

  void titleY;
  void descY0;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeXml(proj.name)}: ${escapeXml(proj.description.join(" "))}">
  <defs>
    <clipPath id="pc${index}"><rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="12" /></clipPath>
  </defs>
  <style>
    .sans { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .feat { font-size: 11px; font-weight: 700; fill: ${featTxt}; }
    .code { font-size: 9.5px; font-weight: 700; fill: ${tagTxt}; letter-spacing: 0.5px; }
    .title { font-size: 19px; font-weight: 800; fill: ${titleCol}; }
    .desc { font-size: 13px; fill: ${descCol}; }
    .tag { font-size: 11px; font-weight: 600; fill: ${tagTxt}; }
  </style>
  <g clip-path="url(#pc${index})">
    <rect x="0" y="0" width="${W}" height="${H}" fill="${bg}" />
    <rect x="0" y="0" width="${W}" height="${proj.featured ? "4" : "3"}" fill="${topStripe}" />
    ${featuredPill}
    <text x="22" y="${adjTitleY}" class="sans title">${escapeXml(proj.name)}</text>
    <text x="22" y="${adjDescY0}" class="sans desc">${escapeXml(proj.description[0] || "")}</text>
    <text x="22" y="${adjDescY0 + 18}" class="sans desc">${escapeXml(proj.description[1] || "")}</text>
    ${tagNodes}
  </g>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="12" fill="none" stroke="${border}" stroke-width="${proj.featured ? "1.8" : "1.2"}" />
</svg>
`;
}

function buildActionButtonSvg(label, variant, theme) {
  const isDark = theme === "dark";
  const isPrimary = variant === "demo";
  const bg = isPrimary
    ? (isDark ? "#0D9488" : "#0F766E")
    : (isDark ? "#21262D" : "#F8FAFC");
  const border = isPrimary
    ? (isDark ? "#14B8A6" : "#0F766E")
    : (isDark ? "#30363D" : "#CBD5E1");
  const txtCol = isPrimary
    ? "#FFFFFF"
    : (isDark ? "#E6EDF3" : "#1F2937");
  const W = 208;
  const H = 36;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeXml(label)}">
  <style>
    .btn { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; font-size: 13px; font-weight: 700; fill: ${txtCol}; }
  </style>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="8" fill="${bg}" stroke="${border}" stroke-width="1.2" />
  <text x="${W / 2}" y="22.5" text-anchor="middle" class="btn">${escapeXml(label)}</text>
</svg>
`;
}

function buildHighlightCardSvg(item, theme) {
  const isDark = theme === "dark";
  const bg = isDark ? "#161B22" : "#FFFFFF";
  const border = isDark ? "#30363D" : "#D0D7DE";
  const titleCol = isDark ? "#F0F6FC" : "#111827";
  const subCol = isDark ? "#94A3B8" : "#4B5563";
  const kCol = isDark ? "#2DD4BF" : "#0F766E";
  const W = 286;
  const H = 104;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeXml(item.title)}: ${escapeXml(item.lines.join(" "))}">
  <style>
    .sans { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .tag { font-size: 10px; font-weight: 700; fill: ${kCol}; letter-spacing: 0.6px; }
    .t { font-size: 15px; font-weight: 800; fill: ${titleCol}; }
    .s { font-size: 12.2px; fill: ${subCol}; }
  </style>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="12" fill="${bg}" stroke="${border}" stroke-width="1.2" />
  <rect x="1" y="16" width="3" height="24" rx="1.5" fill="${kCol}" />
  <text x="18" y="29" class="mono tag">${escapeXml(item.kicker)}</text>
  <text x="18" y="51" class="sans t">${escapeXml(item.title)}</text>
  <text x="18" y="73" class="sans s">${escapeXml(item.lines[0] || "")}</text>
  <text x="18" y="90" class="sans s">${escapeXml(item.lines[1] || "")}</text>
</svg>
`;
}

async function fetchLatestPush(username) {
  const headers = {
    "User-Agent": "Sejalsoni30-bento-updater",
    Accept: "application/vnd.github+json",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  const res = await fetch(
    `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=pushed&per_page=10&type=owner`,
    { headers }
  );
  if (!res.ok) throw new Error(`GitHub repos API ${res.status}`);
  const repos = (await res.json())
    .filter((r) => !r.private && !r.fork && !r.archived && r.name.toLowerCase() !== username.toLowerCase())
    .slice(0, 4)
    .map((r) => ({
      name: truncate(String(r.name), 24),
      fullName: String(r.name),
      language: r.language ? String(r.language) : "Code",
      pushedDate: String(r.pushed_at || "").slice(0, 10),
      htmlUrl: safeHttpUrl(r.html_url),
      homepage: safeHttpUrl(r.homepage),
    }));
  return repos;
}

async function main() {
  const state = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "universe-state.json"), "utf8"));
  const missions = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "missions.json"), "utf8"));
  const dateInfo = getDatePartsInTimeZone(new Date(), "Asia/Kolkata");
  const username = process.env.GH_USERNAME || "Sejalsoni30";

  let latestList = [];
  try {
    latestList = await fetchLatestPush(username);
    fs.writeFileSync(
      path.join(ROOT, "data", "signal-state.json"),
      `${JSON.stringify({ syncedDate: dateInfo.isoDate, latest: latestList }, null, 2)}\n`,
      "utf8"
    );
  } catch (err) {
    console.warn(`Could not refresh live repo list, using cached signal-state: ${err.message}`);
    const cached = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "signal-state.json"), "utf8"));
    latestList = cached.latest || [];
  }

  const latestRepo = latestList[0] || null;
  const assetsDir = path.join(ROOT, "assets");
  fs.mkdirSync(assetsDir, { recursive: true });

  // 1. Hero identity card & Currently Building banner
  for (const theme of ["dark", "light"]) {
    fs.writeFileSync(path.join(assetsDir, `header-card-${theme}.svg`), buildHeaderCardSvg(state, theme), "utf8");
    fs.writeFileSync(path.join(assetsDir, `building-card-${theme}.svg`), buildBuildingBannerSvg(latestRepo, state, dateInfo, theme), "utf8");
    fs.writeFileSync(path.join(assetsDir, `btn-repo-${theme}.svg`), buildActionButtonSvg("Repo", "repo", theme), "utf8");
    fs.writeFileSync(path.join(assetsDir, `btn-demo-${theme}.svg`), buildActionButtonSvg("Live Demo ↗", "demo", theme), "utf8");
  }

  // 2. 4 Featured Bento Project cards
  missions.forEach((proj, idx) => {
    for (const theme of ["dark", "light"]) {
      fs.writeFileSync(path.join(assetsDir, `card-${idx + 1}-${theme}.svg`), buildProjectCardSvg(proj, idx, theme), "utf8");
    }
  });

  // 3. 3 Real Credentials & Focus Bento cards
  const highlights = [
    {
      kicker: "EDUCATION",
      title: "B.Tech in Computer Science",
      lines: ["Completed at Sardar Patel", "University, Balaghat."],
    },
    {
      kicker: "TRAINING",
      title: "Full-Stack & MERN",
      lines: ["RTSoft Solutions & Connect", "Shiksha certified training."],
    },
    {
      kicker: "DAILY FOCUS",
      title: "TypeScript & GenAI Apps",
      lines: ["Shipping practical Gemini", "workflows & live web tools."],
    },
  ];
  highlights.forEach((h, idx) => {
    for (const theme of ["dark", "light"]) {
      fs.writeFileSync(path.join(assetsDir, `highlight-${idx + 1}-${theme}.svg`), buildHighlightCardSvg(h, theme), "utf8");
    }
  });

  console.log(`Generated all Bento UI SVGs (state=${state.id}, latest=${latestRepo?.fullName || "none"}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
