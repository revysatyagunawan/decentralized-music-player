import { pool } from '../db/pool.js';

const SELECT_PUBLIC = `
  SELECT id, title, artist_name, owner_webid, cover_url, duration_seconds,
         genre, stream_access, download_enabled, download_price_cents,
         download_currency, audio_url, status, created_at
  FROM tracks
  WHERE deleted_at IS NULL AND visibility = 'public' AND status = 'available'
`;

function parseDatePublished(value) {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
  if (match) {
    const d = new Date(`${match[1]}T00:00:00Z`);
    if (!Number.isNaN(d.getTime())) return match[1];
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

export async function findPublic(limit, offset, sort) {
  const [column, direction] = sort.split(':');
  const allowedCols = ['created_at', 'title'];
  const allowedDirs = ['asc', 'desc'];
  const col = allowedCols.includes(column) ? column : 'created_at';
  const dir = allowedDirs.includes(direction) ? direction.toUpperCase() : 'DESC';

  const { rows } = await pool.query(
    `${SELECT_PUBLIC} ORDER BY ${col} ${dir} LIMIT $1 OFFSET $2`,
    [limit, offset],
  );
  return rows;
}

export async function countPublic() {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM tracks
     WHERE deleted_at IS NULL AND visibility = 'public' AND status = 'available'`,
  );
  return rows[0].total;
}

export async function findFeedByFollowerId(followerId, limit = 20, offset = 0) {
  const { rows } = await pool.query(
    `SELECT t.id, t.title, t.artist_name, t.owner_webid, t.cover_url, t.duration_seconds,
            t.genre, t.stream_access, t.download_enabled, t.download_price_cents,
            t.download_currency, t.audio_url, t.status, t.created_at
     FROM tracks t
     JOIN follows f ON f.followed_webid = t.owner_webid
     WHERE f.follower_id = $1
       AND t.deleted_at IS NULL
       AND t.visibility = 'public'
       AND t.status = 'available'
       AND t.created_at >= now() - INTERVAL '30 days'
     ORDER BY t.created_at DESC
     LIMIT $2 OFFSET $3`,
    [followerId, limit, offset],
  );
  return rows;
}

export async function countFeedByFollowerId(followerId) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM tracks t
     JOIN follows f ON f.followed_webid = t.owner_webid
     WHERE f.follower_id = $1
       AND t.deleted_at IS NULL
       AND t.visibility = 'public'
       AND t.status = 'available'
       AND t.created_at >= now() - INTERVAL '30 days'`,
    [followerId],
  );
  return rows[0].total;
}

export async function findDistinctGenres() {
  const { rows } = await pool.query(
    `SELECT DISTINCT TRIM(g) AS genre
     FROM tracks, unnest(genre) AS g
     WHERE deleted_at IS NULL
       AND visibility = 'public'
       AND status = 'available'
       AND TRIM(g) <> ''
     ORDER BY genre ASC`,
  );
  return rows.map((r) => r.genre);
}

export async function findRelatedByGenres(trackId, genres, limit = 5) {
  const normalized = (genres || [])
    .map((g) => g.trim().toLowerCase())
    .filter(Boolean);

  if (normalized.length === 0) return [];

  const { rows } = await pool.query(
    `SELECT id, title, artist_name, owner_webid, cover_url, duration_seconds,
            genre, stream_access, download_enabled, download_price_cents,
            download_currency, audio_url, status, created_at
     FROM tracks
     WHERE id <> $1
       AND deleted_at IS NULL
       AND visibility = 'public'
       AND status = 'available'
       AND EXISTS (
         SELECT 1
         FROM unnest(genre) AS g
         WHERE LOWER(TRIM(g)) = ANY($2::text[])
       )
     ORDER BY RANDOM()
     LIMIT $3`,
    [trackId, normalized, limit],
  );
  return rows;
}

export async function suggest(query, limit = 5) {
  const pattern = `%${query}%`;

  const [trackRes, artistRes] = await Promise.all([
    pool.query(
      `SELECT DISTINCT ON (LOWER(title)) id, title AS label
       FROM tracks
       WHERE deleted_at IS NULL
         AND visibility = 'public'
         AND status = 'available'
         AND title ILIKE $1
       ORDER BY LOWER(title), created_at DESC
       LIMIT $2`,
      [pattern, limit],
    ),
    pool.query(
      `SELECT DISTINCT ON (owner_webid, LOWER(artist_name)) owner_webid AS webid, artist_name AS label
       FROM tracks
       WHERE deleted_at IS NULL
         AND visibility = 'public'
         AND status = 'available'
         AND artist_name ILIKE $1
       ORDER BY owner_webid, LOWER(artist_name), created_at DESC
       LIMIT $2`,
      [pattern, limit],
    ),
  ]);

  const tracks = trackRes.rows.map((r) => ({
    type: 'track',
    id: r.id,
    label: r.label,
  }));
  const artists = artistRes.rows.map((r) => ({
    type: 'artist',
    webid: r.webid,
    label: r.label,
  }));

  const combined = [];
  let ti = 0;
  let ai = 0;
  while (combined.length < limit && (ti < tracks.length || ai < artists.length)) {
    if (ti < tracks.length) combined.push(tracks[ti++]);
    if (combined.length < limit && ai < artists.length) combined.push(artists[ai++]);
  }
  return combined;
}

export async function findByOwner(webid, limit = 50, offset = 0) {
  const { rows } = await pool.query(
    `SELECT id, title, artist_name, owner_webid, cover_url, duration_seconds,
            genre, stream_access, audio_url, status, created_at
     FROM tracks
     WHERE owner_webid = $1
       AND deleted_at IS NULL
       AND visibility = 'public'
       AND status = 'available'
     ORDER BY created_at DESC
     LIMIT $2 OFFSET $3`,
    [webid, limit, offset],
  );
  return rows;
}

export async function countByOwner(webid) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM tracks
     WHERE owner_webid = $1
       AND deleted_at IS NULL
       AND visibility = 'public'
       AND status = 'available'`,
    [webid],
  );
  return rows[0].total;
}

export async function search(query, limit = 20, offset = 0) {
  const sanitized = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => `${w}:*`)
    .join(' & ');

  if (!sanitized) return [];

  const { rows } = await pool.query(
    `SELECT id, title, artist_name, owner_webid, cover_url, duration_seconds,
            genre, stream_access, audio_url, status, created_at,
            ts_rank(search_vector, to_tsquery('simple', $1)) AS rank
     FROM tracks
     WHERE deleted_at IS NULL AND visibility = 'public' AND status = 'available'
       AND (
         search_vector @@ to_tsquery('simple', $1)
         OR title ILIKE '%' || $4 || '%'
         OR artist_name ILIKE '%' || $4 || '%'
       )
     ORDER BY rank DESC NULLS LAST, created_at DESC
     LIMIT $2 OFFSET $3`,
    [sanitized, limit, offset, query],
  );
  return rows;
}

export async function findById(id) {
  const { rows } = await pool.query(
    `SELECT * FROM tracks WHERE id = $1 AND deleted_at IS NULL`,
    [id],
  );
  return rows[0] || null;
}

export async function upsertFromPod(data) {
  const releasedAt =
    data.released_at !== undefined
      ? parseDatePublished(data.released_at)
      : parseDatePublished(data.datePublished);

  const { rows } = await pool.query(
    `INSERT INTO tracks (
       owner_id, owner_webid, pod_resource_url, audio_url, cover_url,
       title, artist_name, description, genre, duration_seconds,
       musicbrainz_recording_id, isrc_code,
       lyrics, composer, lyricist, producer, released_at,
       status, synced_at, source_updated_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,'available',now(),now())
     ON CONFLICT (pod_resource_url) DO UPDATE SET
       audio_url = EXCLUDED.audio_url,
       cover_url = EXCLUDED.cover_url,
       title = EXCLUDED.title,
       artist_name = EXCLUDED.artist_name,
       description = EXCLUDED.description,
       genre = EXCLUDED.genre,
       duration_seconds = EXCLUDED.duration_seconds,
       musicbrainz_recording_id = EXCLUDED.musicbrainz_recording_id,
       isrc_code = EXCLUDED.isrc_code,
       lyrics = EXCLUDED.lyrics,
       composer = EXCLUDED.composer,
       lyricist = EXCLUDED.lyricist,
       producer = EXCLUDED.producer,
       released_at = EXCLUDED.released_at,
       status = 'available',
       synced_at = now(),
       source_updated_at = now(),
       deleted_at = NULL,
       updated_at = now()
     RETURNING *`,
    [
      data.owner_id,
      data.owner_webid,
      data.pod_resource_url,
      data.audio_url,
      data.cover_url,
      data.title,
      data.artist_name,
      data.description,
      data.genre,
      data.duration_seconds,
      data.musicbrainz_recording_id,
      data.isrc_code,
      data.lyrics || null,
      data.composer || null,
      data.lyricist || null,
      data.producer || null,
      releasedAt,
    ],
  );
  return rows[0];
}

export async function findByOwnerId(ownerId) {
  const { rows } = await pool.query(
    `SELECT id, title, artist_name, owner_webid, cover_url, duration_seconds,
            genre, stream_access, download_enabled, download_price_cents,
            download_currency, tip_enabled, visibility, status,
            audio_url, created_at
     FROM tracks
     WHERE owner_id = $1 AND deleted_at IS NULL
     ORDER BY created_at DESC`,
    [ownerId],
  );
  return rows;
}

export async function findAllForExportByOwnerId(ownerId) {
  const { rows } = await pool.query(
    `SELECT id, title, pod_resource_url, audio_url, cover_url, status, created_at
     FROM tracks
     WHERE owner_id = $1 AND deleted_at IS NULL
     ORDER BY created_at DESC`,
    [ownerId],
  );
  return rows;
}

export async function updateTrack(id, updates) {
  const fields = [];
  const values = [];
  let idx = 1;

  const allowed = [
    'title',
    'artist_name',
    'description',
    'genre',
    'stream_access',
    'download_enabled',
    'download_price_cents',
    'download_currency',
    'tip_enabled',
    'visibility',
  ];

  for (const key of allowed) {
    if (updates[key] !== undefined) {
      fields.push(`${key} = $${idx}`);
      values.push(updates[key]);
      idx++;
    }
  }

  if (fields.length === 0) return null;

  values.push(id);

  const { rows } = await pool.query(
    `UPDATE tracks
     SET ${fields.join(', ')}, updated_at = now()
     WHERE id = $${idx} AND deleted_at IS NULL
     RETURNING *`,
    values,
  );
  return rows[0] || null;
}

export async function markDeletedStatus(id) {
  const { rows } = await pool.query(
    `UPDATE tracks
     SET status = 'deleted', last_verified_at = now(), updated_at = now()
     WHERE id = $1 AND deleted_at IS NULL
     RETURNING id, status, last_verified_at`,
    [id],
  );
  return rows[0] || null;
}

export async function updateLastVerified(id) {
  const { rowCount } = await pool.query(
    `UPDATE tracks
     SET last_verified_at = now(), updated_at = now()
     WHERE id = $1 AND deleted_at IS NULL`,
    [id],
  );
  return rowCount > 0;
}

export async function softDelete(id) {
  const { rowCount } = await pool.query(
    `UPDATE tracks
     SET deleted_at = now(), status = 'deleted', updated_at = now()
     WHERE id = $1 AND deleted_at IS NULL`,
    [id],
  );
  return rowCount > 0;
}
