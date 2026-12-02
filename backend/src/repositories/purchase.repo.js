import { pool } from '../db/pool.js';

export async function findForExportByUser(userId, webid) {
  const { rows } = await pool.query(
    `SELECT p.id,
            CASE
              WHEN p.buyer_id = $1 OR p.buyer_webid = $2 THEN 'buyer'
              ELSE 'recipient'
            END AS role,
            p.track_id,
            t.title AS track_title,
            p.type,
            p.amount_cents,
            p.currency,
            p.status,
            p.gateway,
            p.gateway_ref,
            p.buyer_webid,
            p.recipient_webid,
            p.paid_at,
            p.created_at
     FROM purchases p
     LEFT JOIN tracks t ON t.id = p.track_id
     WHERE p.buyer_id = $1 OR p.buyer_webid = $2 OR p.recipient_webid = $2
     ORDER BY p.created_at DESC`,
    [userId, webid],
  );
  return rows;
}
