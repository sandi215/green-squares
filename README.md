# Green Squares — Your 2026 in Code

**Netlify Unwrapped, Track 2 (year in review).** Paste a GitHub username and get
your 2026 in code, one square at a time: an AI-written story, a developer
persona, achievements, your activity rhythm month by month, a downloadable
poster, and a public share link. No login, no setup, free to use.

No GitHub account? Tell your year in three lines and the story is written from
that instead. Curious first? Open the site with `?demo=1` for a labelled sample.

## Primitives (both are core features, not decoration)

- **Netlify AI Gateway** — every story (headline, persona, three-paragraph
  narrative, achievements, caption) is written by a model called through the
  gateway from a Netlify Function (`netlify/functions/generate-review.js`).
  No provider keys exist in this repo: the OpenAI SDK is instantiated with no
  key or base URL and Netlify injects the gateway credentials at runtime.
  Primary model `gpt-4o-mini` (verified on the live providers endpoint),
  fallback `gpt-4.1-mini`. Stats are whitelisted/clamped server-side before
  they reach the prompt, output is schema-validated, and generation is capped
  per hour to protect free-plan credits.
- **Netlify Database** — every wrap is stored (`reviews` table) so its public
  share link `/r/<id>` works for anyone; GitHub stats are cached for 24h
  (`github_cache`) so repeat wraps don't burn GitHub's unauthenticated rate
  limit or AI credits. Migrations in `netlify/database/migrations/` apply
  automatically on deploy. If the database is unavailable, the story still
  generates — only the share link degrades.

## Honest data

GitHub's public events API only exposes a recent window (~300 events) without
login. Streaks, active days, busiest month and peak hours therefore describe
that window, and the UI and the AI prompt both say so explicitly — nothing is
presented as a full-year total that isn't. Repo counts (created in 2026),
stars and language mix cover public repositories. Only public data is read;
no token is ever requested.

## Stack

Vite + React (static SPA) · Netlify Functions (Node, ESM) ·
`@netlify/database` (Neon Postgres) · GitHub public REST API · poster rendered
client-side on a canvas.

## Run it

```bash
npm install
npm test            # stats math unit tests
npm run build       # production build
netlify dev         # full local dev (needs a linked Netlify site)
```

The first production deploy activates the AI Gateway and provisions the
database. No environment variables are needed — and do **not** set your own
`OPENAI_API_KEY`: that would bypass gateway routing.

## Rules notes

- App created after 1 Dec 2026; Track 2 window 8–14 Dec 2026.
- Deployed on Netlify, public and free through 31 Dec 2026.
- No new production deploys after the deadline until winners are announced
  (18 Dec 2026).
