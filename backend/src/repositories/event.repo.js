import { pool } from '../db/pool.js';

export async function recordPlay(userId, trackId) {
  const { rows } = await pool.query(
    `INSERT INTO events (event_type, user_id, track_id, metadata)
     VALUES ('play', $1, $2, '{}'::jsonb)
     RETURNING id, created_at`,
    [userId, trackId],
  );
  return rows[0];
}

export async function findRecentPlaysByUser(userId, limit = 5) {
  const { rows } = await pool.query(
    `SELECT t.id, t.title, t.artist_name, t.owner_webid, t.cover_url, t.duration_seconds,
            t.genre, t.stream_access, t.download_enabled, t.download_price_cents,
            t.download_currency, t.audio_url, t.status, t.created_at,
            recent.played_at
     FROM (
       SELECT track_id, MAX(created_at) AS played_at
       FROM events
       WHERE event_type = 'play'
         AND user_id = $1
         AND track_id IS NOT NULL
       GROUP BY track_id
       ORDER BY played_at DESC
       LIMIT $2
     ) recent
     JOIN tracks t ON t.id = recent.track_id
     WHERE t.deleted_at IS NULL AND t.status = 'available'
     ORDER BY recent.played_at DESC`,
    [userId, limit],
  );
  return rows;
}
