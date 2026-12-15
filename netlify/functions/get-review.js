// get-review — public read of a saved review for the share page (/r/:id).
import { getDatabase } from "@netlify/database";

export async function handler(event) {
  const id = event.queryStringParameters?.id;
  if (!id || !/^[\w-]{4,32}$/.test(id)) {
    return { statusCode: 400, body: JSON.stringify({ error: "missing_id" }) };
  }
  try {
    const db = getDatabase();
    const rows = await db.sql`SELECT id, username, stats, review FROM reviews WHERE id = ${id} LIMIT 1`;
    if (!rows.length) {
      return { statusCode: 404, body: JSON.stringify({ error: "not_found" }) };
    }
    const row = rows[0];
    // Manual wraps store empty stats; normalise for the UI.
    const stats = row.stats && row.stats.username ? row.stats : null;
    return { statusCode: 200, body: JSON.stringify({ ...row, stats }) };
  } catch {
    return { statusCode: 503, body: JSON.stringify({ error: "share_unavailable" }) };
  }
}
