// Client helpers — call our own Netlify Functions (AI Gateway is server-side only).
async function post(path, body) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export function fetchStats(username) {
  return post("/.netlify/functions/github-stats", { username });
}

export function generateReview(stats) {
  return post("/.netlify/functions/generate-review", { stats });
}

export function generateReviewManual(highlights) {
  return post("/.netlify/functions/generate-review", { manual: { highlights } });
}

export async function fetchSharedReview(id) {
  const res = await fetch(`/.netlify/functions/get-review?id=${encodeURIComponent(id)}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
