import { useEffect, useMemo, useRef, useState } from "react";
import { fetchStats, generateReview, generateReviewManual, fetchSharedReview } from "./api.js";

const EXAMPLES = ["sindresorhus", "torvalds", "sandi215"];
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

const DEMO = {
  id: null, username: "sample-dev", sample: true,
  stats: {
    username: "sample-dev", name: "Sample Dev", avatar: null, publicRepos: 42, followers: 128,
    repos2026: 9, reposPushed2026: 14, starsTotal: 317, forksTotal: 41,
    topLanguages: [{name:"TypeScript",share:54},{name:"Python",share:27},{name:"Go",share:19}],
    topRepos: [
      {name:"tiny-queue",stars:201,language:"TypeScript"},
      {name:"csv-picnic",stars:74,language:"Python"},
      {name:"go-ferry",stars:42,language:"Go"}],
    eventsSeen: 286, activeDays: 61, longestStreak: 12, busiestMonth: "2026-10",
    dominantHours: "night", monthly: [4,9,18,22,15,11,8,19,31,64,52,33],
  },
  review: {
    headline: "2026: the year the side projects started shipping back.",
    persona: "The Night-Owl Finisher",
    persona_reason: "Most visible activity landed after dark, and October alone carried the year.",
    story: [
      "Nine new repositories in one year is not dabbling — that is a production line with a sense of humour. TypeScript did the heavy lifting at 54% of the language mix, but Python and Go kept sneaking in like they had a key to the building.",
      "The star of the show was tiny-queue, collecting 201 stars while its author was presumably asleep: dominant hours were night-time, and the longest streak ran 12 days straight. Somewhere in there, csv-picnic and go-ferry quietly proved the range was real.",
      "October was the loudest month in recent public activity, and it shows. If 2026 had a thesis, it was this: small tools, finished properly, shipped in public. 2027 just has to keep up.",
    ],
    achievements: [
      {title:"Repo Machine",description:"9 new public repositories created in 2026."},
      {title:"Night Owl",description:"Night was the dominant time to be active."},
      {title:"Streak Keeper",description:"12 active days in a row in recent public activity."},
      {title:"Crowd Favourite",description:"tiny-queue earned 201 stars."},
    ],
    caption: "My 2026 in code: 9 new repos, a 12-day streak, and one very nocturnal shipping habit. #GreenSquares",
  },
};

function monthLabel(ym) {
  if (!ym) return "—";
  const m = Number(String(ym).slice(5, 7));
  return MONTHS[m - 1] ? `${MONTHS[m - 1]} ${String(ym).slice(0, 4)}` : ym;
}
function Stat({ value, label }) {
  return <div className="stat"><div className="stat-value">{value}</div><div className="stat-label">{label}</div></div>;
}

function Result({ data, onReset }) {
  const { stats, review, id, sample } = data;
  const [copied, setCopied] = useState("");
  const shareUrl = id ? `${window.location.origin}/r/${id}` : null;
  async function copy(text, which) {
    try { await navigator.clipboard.writeText(text); setCopied(which); setTimeout(() => setCopied(""), 2000); }
    catch { setCopied("failed"); }
  }
  function downloadPoster() {
    const c = document.createElement("canvas"); c.width = 1200; c.height = 630;
    const x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, 1200, 630);
    g.addColorStop(0, "#0c1a12"); g.addColorStop(1, "#123524");
    x.fillStyle = g; x.fillRect(0, 0, 1200, 630);
    const greens = ["#1d3a28","#216e39","#30a14e","#40c463","#9be9a8"];
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let col = 0; col < 26; col++) for (let row = 0; row < 7; row++) {
      x.fillStyle = greens[Math.floor(rnd() * greens.length)];
      x.beginPath(); x.roundRect(760 + col * 16, 60 + row * 16, 12, 12, 3); x.fill();
    }
    x.fillStyle = "#9be9a8"; x.font = "700 30px system-ui, sans-serif";
    x.fillText("GREEN SQUARES · 2026 IN CODE", 64, 92);
    x.fillStyle = "#f2f7f0"; x.font = "800 54px system-ui, sans-serif";
    let line = "", ly = 180;
    for (const w of String(review.headline || "").split(" ")) {
      if (x.measureText(line + w).width > 980 && line) { x.fillText(line.trim(), 64, ly); ly += 64; line = ""; }
      line += w + " ";
    }
    if (line.trim()) x.fillText(line.trim(), 64, ly);
    x.font = "600 34px system-ui, sans-serif"; x.fillStyle = "#ffd166";
    x.fillText(review.persona || "", 64, ly + 80);
    if (stats) {
      x.font = "500 30px system-ui, sans-serif"; x.fillStyle = "#d7e8d7";
      x.fillText(`@${stats.username} · ${stats.repos2026} new repos · ${stats.starsTotal} stars · ${stats.longestStreak}-day streak`, 64, 560);
    }
    const a = document.createElement("a");
    a.download = `green-squares-${data.username || "2026"}.png`;
    a.href = c.toDataURL("image/png"); a.click();
  }
  const maxMonth = Math.max(1, ...(stats?.monthly || [1]));
  return (
    <section className="result" aria-live="polite">
      {sample && <p className="sample-tag">Sample wrap — try your own username below</p>}
      <p className="persona">{review.persona}</p>
      <h2 className="headline">{review.headline}</h2>
      {review.persona_reason && <p className="persona-reason">{review.persona_reason}</p>}
      {stats && <>
        <div className="stats-grid">
          <Stat value={stats.repos2026} label="new repos in 2026" />
          <Stat value={stats.starsTotal} label="stars earned" />
          <Stat value={`${stats.longestStreak}d`} label="longest streak*" />
          <Stat value={stats.activeDays} label="active days*" />
          <Stat value={monthLabel(stats.busiestMonth)} label="busiest month*" />
          <Stat value={stats.dominantHours} label="peak hours (UTC)*" />
        </div>
        {stats.monthly?.some((n) => n > 0) && (
          <div className="card"><h3>Your recent rhythm, month by month*</h3>
            <div className="bars" role="img" aria-label="Public activity events per month">
              {stats.monthly.map((n, i) => (
                <div className="bar-col" key={i} title={`${MONTHS[i]}: ${n} events`}>
                  <div className="bar" style={{ height: `${Math.max(4, (n / maxMonth) * 100)}%` }} />
                  <span>{MONTHS[i][0]}</span>
                </div>))}
            </div>
          </div>)}
        {stats.topLanguages?.length > 0 && (
          <div className="card"><h3>Language mix</h3>
            {stats.topLanguages.map((l) => (
              <div className="lang" key={l.name}>
                <span className="lang-name">{l.name}</span>
                <div className="lang-track"><div className="lang-fill" style={{ width: `${l.share}%` }} /></div>
                <span className="lang-share">{l.share}%</span>
              </div>))}
            {stats.topRepos?.length > 0 && (
              <p className="top-repos">Top repos: {stats.topRepos.map((r) => `${r.name} (★ ${r.stars})`).join(" · ")}</p>)}
          </div>)}
      </>}
      <div className="card story"><h3>The story of your year</h3>
        {(review.story || []).map((p, i) => <p key={i}>{p}</p>)}
      </div>
      {review.achievements?.length > 0 && (
        <div className="achievements">
          {review.achievements.map((a, i) => (
            <div className="achievement" key={i}>
              <div className="achievement-badge">{String(a.title || "?").slice(0, 1)}</div>
              <h4>{a.title}</h4><p>{a.description}</p>
            </div>))}
        </div>)}
      <div className="share-bar">
        {shareUrl && <button onClick={() => copy(shareUrl, "link")}>{copied === "link" ? "Link copied" : "Copy share link"}</button>}
        {review.caption && <button className="ghost" onClick={() => copy(review.caption, "caption")}>{copied === "caption" ? "Caption copied" : "Copy caption"}</button>}
        <button className="ghost" onClick={downloadPoster}>Download poster</button>
        <button className="ghost" onClick={onReset}>Wrap another year</button>
      </div>
      {copied === "failed" && <p className="hint">Copy failed — long-press to copy manually.</p>}
      {stats && <p className="footnote">* From your most recent public GitHub activity ({stats.eventsSeen} events seen) — GitHub only exposes a recent window without login, so streaks and months describe that window, not all of 2026. Repo, star and language counts cover your 100 most recently updated public repositories.</p>}
    </section>
  );
}

export default function App() {
  const [username, setUsername] = useState("");
  const [phase, setPhase] = useState("idle");
  const [status, setStatus] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [manual, setManual] = useState(["", "", ""]);
  const inputRef = useRef(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("demo") === "1") {
      setResult(DEMO); setPhase("result"); return;
    }
    const m = window.location.pathname.match(/^\/r\/([\w-]+)$/);
    if (m) {
      setPhase("loading"); setStatus("Opening a shared wrap…");
      fetchSharedReview(m[1])
        .then((data) => { setResult(data); setPhase("result"); })
        .catch(() => { setError("That shared wrap could not be found. Make your own below."); setPhase("error"); });
    }
  }, []);

  async function wrap(name) {
    const u = String(name ?? username).trim().replace(/^@/, "");
    if (!u) return;
    setError(""); setPhase("loading");
    try {
      setStatus("Fetching your public activity…");
      const stats = await fetchStats(u);
      setStatus("Writing your story with AI…");
      const data = await generateReview(stats);
      setResult({ ...data, stats: data.stats || stats });
      setPhase("result"); window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      const msg = e.message || "";
      if (msg === "user_not_found") setError(`No public GitHub user called “${u}”. Check the spelling, or tell your year manually below.`);
      else if (msg === "rate_limited") setError("GitHub is rate-limiting us right now. Wait a few minutes, or tell your year manually below.");
      else if (msg === "gateway_not_active") setError("The AI storyteller is warming up. Try again in a minute.");
      else if (msg === "busy") setError("Lots of wraps happening right now. Give it a few minutes and try again.");
      else setError("Something went wrong writing your wrap. Please try again.");
      setPhase("error");
    }
  }
  async function wrapManual() {
    const highlights = manual.map((s) => s.trim()).filter(Boolean);
    if (!highlights.length) return;
    setError(""); setPhase("loading"); setStatus("Writing your story with AI…");
    try {
      const data = await generateReviewManual(highlights);
      setResult(data); setPhase("result"); window.scrollTo({ top: 0, behavior: "smooth" });
    } catch { setError("Something went wrong writing your wrap. Please try again."); setPhase("error"); }
  }
  function reset() {
    setResult(null); setError(""); setPhase("idle");
    window.history.replaceState(null, "", "/");
    setTimeout(() => inputRef.current?.focus(), 50);
  }
  const squares = useMemo(() => {
    let seed = 42; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    return Array.from({ length: 7 * 26 }, () => Math.floor(rnd() * 5));
  }, []);

  return (
    <main>
      <header className="hero">
        <div className="squares" aria-hidden="true">{squares.map((v, i) => <span key={i} className={`sq sq-${v}`} />)}</div>
        <p className="kicker">Netlify Unwrapped · Track 2 · Year in review</p>
        <h1>Green Squares</h1>
        <p className="tagline">Your 2026 in code, one square at a time — written by AI from your public GitHub activity. No login, no setup.</p>
      </header>

      {phase !== "result" && (
        <section className="panel">
          <form onSubmit={(e) => { e.preventDefault(); wrap(); }}>
            <label htmlFor="username">GitHub username</label>
            <div className="input-row">
              <input id="username" ref={inputRef} value={username}
                onChange={(e) => setUsername(e.target.value)} placeholder="e.g. sindresorhus"
                autoComplete="off" autoCapitalize="none" spellCheck="false" disabled={phase === "loading"} />
              <button type="submit" disabled={phase === "loading" || !username.trim()}>
                {phase === "loading" ? "Wrapping…" : "Wrap my year"}
              </button>
            </div>
          </form>
          <p className="examples">Try: {EXAMPLES.map((ex) => (
            <button key={ex} className="chip" disabled={phase === "loading"}
              onClick={() => { setUsername(ex); wrap(ex); }}>{ex}</button>))}
            <button className="chip" onClick={() => { setResult(DEMO); setPhase("result"); }}>see a sample</button>
          </p>
          {phase === "loading" && (
            <div className="loader" role="status">
              <div className="loader-squares" aria-hidden="true">
                {Array.from({ length: 14 }).map((_, i) => <span key={i} style={{ animationDelay: `${i * 0.09}s` }} />)}
              </div><p>{status}</p>
            </div>)}
          {phase === "error" && <div className="error" role="alert"><p>{error}</p></div>}
          <details className="manual" open={phase === "error"}>
            <summary>No GitHub? Tell your year in three lines</summary>
            {manual.map((v, i) => (
              <input key={i} value={v} maxLength={140}
                onChange={(e) => setManual(manual.map((m, j) => (j === i ? e.target.value : m)))}
                placeholder={["Something you shipped or finished…","Something you learned the hard way…","A moment you are proud of…"][i]}
                aria-label={`Highlight ${i + 1}`} />))}
            <button onClick={wrapManual} disabled={phase === "loading" || !manual.some((s) => s.trim())}>
              Write my year from this
            </button>
          </details>
        </section>
      )}

      {phase === "result" && result && <Result data={result} onReset={reset} />}

      <footer>
        <p>Built with <strong>Netlify AI Gateway</strong> (the story) and <strong>Netlify Database</strong> (share links + caching). Only public GitHub data is read; no token, no login. Your wrap is stored so its share link works.</p>
      </footer>
    </main>
  );
}
