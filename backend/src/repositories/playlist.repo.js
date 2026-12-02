import { pool } from '../db/pool.js';

export async function create({ owner_id, owner_webid, name, description, visibility }) {
  const { rows } = await pool.query(
    `INSERT INTO playlists (owner_id, owner_webid, name, description, visibility)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, owner_id, owner_webid, name, description, visibility, created_at, updated_at`,
    [owner_id, owner_webid, name, description ?? null, visibility || 'private'],
  );
  return { ...rows[0], track_count: 0 };
}

export async function findByOwnerId(ownerId) {
  const { rows } = await pool.query(
    `SELECT p.id, p.owner_id, p.owner_webid, p.name, p.description, p.visibility,
            p.created_at, p.updated_at,
            u.display_name AS owner_name,
            COUNT(t.id)::int AS track_count
     FROM playlists p
     LEFT JOIN users u ON u.id = p.owner_id
     LEFT JOIN playlist_tracks pt ON pt.playlist_id = p.id
     LEFT JOIN tracks t ON t.id = pt.track_id AND t.deleted_at IS NULL AND t.status = 'available'
     WHERE p.owner_id = $1
     GROUP BY p.id, u.display_name
     ORDER BY p.updated_at DESC, p.created_at DESC`,
    [ownerId],
  );
  return rows;
}

export async function findById(id) {
  const { rows } = await pool.query(
    `SELECT p.id, p.owner_id, p.owner_webid, p.name, p.description, p.visibility,
            p.created_at, p.updated_at,
            u.display_name AS owner_name
     FROM playlists p
     LEFT JOIN users u ON u.id = p.owner_id
     WHERE p.id = $1`,
    [id],
  );
  return rows[0] || null;
}

export async function findTracksByPlaylistId(playlistId) {
  const { rows } = await pool.query(
    `SELECT t.id, t.title, t.artist_name, t.owner_webid, t.cover_url, t.duration_seconds,
            t.genre, t.stream_access, t.download_enabled, t.download_price_cents,
            t.download_currency, t.audio_url, t.status, t.created_at,
            pt.position, pt.added_at
     FROM playlist_tracks pt
     JOIN tracks t ON t.id = pt.track_id
     WHERE pt.playlist_id = $1
       AND t.deleted_at IS NULL
       AND t.status = 'available'
     ORDER BY pt.position ASC, pt.added_at ASC`,
    [playlistId],
  );
  return rows;
}

export async function update(id, updates) {
  const fields = [];
  const values = [];
  let idx = 1;

  for (const key of ['name', 'description', 'visibility']) {
    if (updates[key] !== undefined) {
      fields.push(`${key} = $${idx}`);
      values.push(updates[key]);
      idx++;
    }
  }

  if (fields.length === 0) return null;
  values.push(id);

  const { rows } = await pool.query(
    `UPDATE playlists
     SET ${fields.join(', ')}, updated_at = now()
     WHERE id = $${idx}
     RETURNING id, owner_id, owner_webid, name, description, visibility, created_at, updated_at`,
    values,
  );
  return rows[0] || null;
}

export async function remove(id) {
  const { rowCount } = await pool.query(`DELETE FROM playlists WHERE id = $1`, [id]);
  return rowCount > 0;
}

export async function addTrack(playlistId, trackId) {
  const { rows } = await pool.query(
    `INSERT INTO playlist_tracks (playlist_id, track_id, position)
     VALUES (
       $1,
       $2,
       COALESCE((SELECT MAX(position) + 1 FROM playlist_tracks WHERE playlist_id = $1), 0)
     )
     ON CONFLICT (playlist_id, track_id) DO NOTHING
     RETURNING playlist_id, track_id, position, added_at`,
    [playlistId, trackId],
  );

  if (rows[0]) {
    await pool.query(`UPDATE playlists SET updated_at = now() WHERE id = $1`, [playlistId]);
  }
  return rows[0] || null;
}

export async function removeTrack(playlistId, trackId) {
  const { rowCount } = await pool.query(
    `DELETE FROM playlist_tracks WHERE playlist_id = $1 AND track_id = $2`,
    [playlistId, trackId],
  );

  if (rowCount > 0) {
    await pool.query(`UPDATE playlists SET updated_at = now() WHERE id = $1`, [playlistId]);
  }
  return rowCount > 0;
}
