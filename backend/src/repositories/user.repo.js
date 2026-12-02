import { pool } from '../db/pool.js';

export async function upsertByWebId(webid, displayName) {
  const { rows } = await pool.query(
    `INSERT INTO users (webid, display_name)
     VALUES ($1, $2)
     ON CONFLICT (webid) DO UPDATE
     SET display_name = CASE
           WHEN users.display_name = '' THEN EXCLUDED.display_name
           ELSE users.display_name
         END,
         updated_at = now()
     RETURNING id, webid, display_name, bio, avatar_url, is_admin, created_at`,
    [webid, displayName],
  );
  return rows[0];
}

export async function findById(id) {
  const { rows } = await pool.query(
    `SELECT id, webid, display_name, bio, avatar_url, is_admin, created_at
     FROM users WHERE id = $1`,
    [id],
  );
  return rows[0] || null;
}

export async function findByWebId(webid) {
  const { rows } = await pool.query(
    `SELECT id, webid, display_name, bio, avatar_url, is_admin, created_at
     FROM users WHERE webid = $1`,
    [webid],
  );
  return rows[0] || null;
}

export async function updateProfile(id, { display_name, bio }) {
  const sets = [];
  const params = [];

  if (display_name !== undefined) {
    params.push(display_name);
    sets.push(`display_name = $${params.length}`);
  }
  if (bio !== undefined) {
    params.push(bio);
    sets.push(`bio = $${params.length}`);
  }

  if (sets.length === 0) {
    return await findById(id);
  }

  sets.push('updated_at = now()');
  params.push(id);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `UPDATE users
       SET ${sets.join(', ')}
       WHERE id = $${params.length}
       RETURNING id, webid, display_name, bio, avatar_url, is_admin, created_at`,
      params,
    );
    const updatedUser = rows[0] || null;

    if (updatedUser && display_name !== undefined) {
      await client.query(
        `UPDATE tracks
         SET artist_name = $1, updated_at = now()
         WHERE owner_id = $2`,
        [updatedUser.display_name, updatedUser.id],
      );
    }

    await client.query('COMMIT');
    return updatedUser;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
