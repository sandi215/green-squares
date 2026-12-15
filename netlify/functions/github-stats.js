// github-stats — public GitHub activity -> computed stats.
// No auth (60 req/hr/IP). Cached 24h in Netlify Database when available;
// if the database is not provisioned yet, stats still work (cache is a bonus,
// not a hard dependency — the AI story is the core feature).
import { getDatabase } from "@netlify/database";

const GH = "https://api.github.com";
const HEADERS = { Accept: "application/vnd.github+json", "User-Agent": "GreenSquares" };
const YEAR = 2026;

async function gh(path) {
  const res = await fetch(`${GH}${path}`, { headers: HEADERS });
  if (res.status === 404) { const e = new Error("user_not_found"); e.status = 404; throw e; }
  if (res.status === 403 || res.status === 429) { const e = new Error("rate_limited"); e.status = 403; throw e; }
  if (!res.ok) throw new Error(`github_${res.status}`);
  return res.json();
}

export function computeStats(profile, repos, events) {
  const repos2026 = repos.filter((r) => new Date(r.created_at).getUTCFullYear() === YEAR);
  const reposPushed2026 = repos.filter((r) => r.pushed_at && new Date(r.pushed_at).getUTCFullYear() === YEAR);
  const starsTotal = repos.reduce((s, r) => s + (r.stargazers_count || 0), 0);
  const forksTotal = repos.reduce((s, r) => s + (r.forks_count || 0), 0);

  const langWeight = {};
  for (const r of repos) {
    if (r.language) langWeight[r.language] = (langWeight[r.language] || 0) + (r.size || 1);
  }
  const langTotal = Object.values(langWeight).reduce((a, b) => a + b, 0) || 1;
  const topLanguages = Object.entries(langWeight)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name, w]) => ({ name, share: Math.max(1, Math.round((w / langTotal) * 100)) }));

  const topRepos = [...repos]
    .sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0))
    .slice(0, 3)
    .map((r) => ({ name: r.name, stars: r.stargazers_count || 0, language: r.language || null }));

  // NOTE: GitHub's public events API only exposes a recent window
  // (~300 events / ~90 days) without auth. Streaks/months below describe
  // that window honestly; the UI and the AI prompt both say so.
  const days = new Set(events.map((e) => e.created_at.slice(0, 10)));
  const sorted = [...days].sort();
  let longestStreak = 0, run = 0, prev = null;
  for (const d of sorted) {
    const cur = new Date(d + "T00:00:00Z").getTime();
    run = prev !== null && cur - prev === 86400000 ? run + 1 : 1;
    longestStreak = Math.max(longestStreak, run);
    prev = cur;
  }

  const monthly = Array(12).fill(0);
  const monthCounts = {};
  const eventTypes = {};
  const hours = { night: 0, morning: 0, day: 0, evening: 0 };
  for (const e of events) {
    const ym = e.created_at.slice(0, 7);
    monthCounts[ym] = (monthCounts[ym] || 0) + 1;
    if (ym.startsWith(String(YEAR))) monthly[Number(ym.slice(5, 7)) - 1]++;
    eventTypes[e.type] = (eventTypes[e.type] || 0) + 1;
    const h = Number(e.created_at.slice(11, 13));
    if (h >= 22 || h < 6) hours.night++; else if (h < 12) hours.morning++;
    else if (h < 18) hours.day++; else hours.evening++;
  }
  const busiestMonth = Object.entries(monthCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const dominantHours = events.length
    ? Object.entries(hours).sort((a, b) => b[1] - a[1])[0][0]
    : "day";

  return {
    username: profile.login,
    name: profile.name || null,
    avatar: profile.avatar_url || null,
    publicRepos: profile.public_repos || 0,
    followers: profile.followers || 0,
    joinedYear: profile.created_at ? new Date(profile.created_at).getUTCFullYear() : null,
    repos2026: repos2026.length,
    reposPushed2026: reposPushed2026.length,
    starsTotal,
    forksTotal,
    topLanguages,
    topRepos,
    eventsSeen: events.length,
    activeDays: days.size,
    longestStreak,
    busiestMonth,
    dominantHours,
    monthly,
    eventTypes,
    activityNote: "Streaks, active days, months and peak hours come from the most recent public events window GitHub exposes without login, not the full year. Repo, star and language counts cover the 100 most recently updated public repositories.",
  };
}

function tryDb() {
  try { return getDatabase(); } catch { return null; }
}

export async function handler(event) {
  try {
    const { username } = JSON.parse(event.body || "{}");
    const u = String(username || "").trim().replace(/^@/, "");
    if (!u || !/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(u)) {
      return { statusCode: 400, body: JSON.stringify({ error: "invalid_username" }) };
    }

    const db = tryDb();
    if (db) {
      try {
        const cached = await db.sql`SELECT payload FROM github_cache WHERE username = ${u.toLowerCase()} AND fetched_at > now() - interval '24 hours'`;
        if (cached.length) {
          return { statusCode: 200, body: JSON.stringify({ ...cached[0].payload, cached: true }) };
        }
      } catch { /* cache unavailable — fall through to live fetch */ }
    }

    const [profile, repos] = await Promise.all([
      gh(`/users/${encodeURIComponent(u)}`),
      gh(`/users/${encodeURIComponent(u)}/repos?per_page=100&sort=updated`),
    ]);
    let events = [];
    for (let p = 1; p <= 3; p++) {
      const page = await gh(`/users/${encodeURIComponent(u)}/events/public?per_page=100&page=${p}`);
      events = events.concat(page);
      if (page.length < 100) break;
    }

    const stats = computeStats(profile, repos, events);
    if (db) {
      try {
        await db.sql`
          INSERT INTO github_cache (username, payload) VALUES (${u.toLowerCase()}, ${JSON.stringify(stats)}::jsonb)
          ON CONFLICT (username) DO UPDATE SET payload = EXCLUDED.payload, fetched_at = now()`;
      } catch { /* non-fatal */ }
    }
    return { statusCode: 200, body: JSON.stringify({ ...stats, cached: false }) };
  } catch (e) {
    const status = e.status === 404 ? 404 : e.status === 403 ? 429 : 500;
    const error = status === 500 ? "internal_error" : e.message;
    return { statusCode: status, body: JSON.stringify({ error }) };
  }
}
