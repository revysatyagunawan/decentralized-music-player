import { ZipArchive } from 'archiver';
import * as trackRepo from '../repositories/track.repo.js';
import * as followRepo from '../repositories/follow.repo.js';
import * as purchaseRepo from '../repositories/purchase.repo.js';
import * as solidService from './solid.service.js';
import { logger } from '../utils/logger.js';

function slugify(text) {
  return (text || 'track')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 50) || 'track';
}

function escapeCsv(val) {
  if (val === null || val === undefined) return '';
  const str = val instanceof Date ? val.toISOString() : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers, rows) {
  const lines = [headers.join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => escapeCsv(row[h])).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export async function streamUserExportZip(user, res, next) {
  const [tracks, followers, purchases] = await Promise.all([
    trackRepo.findAllForExportByOwnerId(user.userId),
    followRepo.findFollowersByWebid(user.webid),
    purchaseRepo.findForExportByUser(user.userId, user.webid),
  ]);

  const followersCsv = toCsv(
    ['follower_webid', 'follower_name', 'created_at'],
    followers,
  );

  const purchasesCsv = toCsv(
    [
      'id',
      'role',
      'track_id',
      'track_title',
      'type',
      'amount_cents',
      'currency',
      'status',
      'gateway',
      'gateway_ref',
      'buyer_webid',
      'recipient_webid',
      'paid_at',
      'created_at',
    ],
    purchases,
  );

  const filename = `solid-music-export-${new Date().toISOString().slice(0, 10)}.zip`;
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  const archive = new ZipArchive({ zlib: { level: 6 } });

  archive.on('warning', (err) => {
    logger.warn({ err }, 'archiver warning');
  });

  archive.on('error', (err) => {
    logger.error({ err }, 'archiver error');
    if (!res.headersSent) {
      next(err);
    } else {
      res.destroy(err);
    }
  });

  archive.pipe(res);

  archive.append(followersCsv, { name: 'followers.csv' });
  archive.append(purchasesCsv, { name: 'purchases.csv' });

  const warnings = [];

  for (const track of tracks) {
    const folder = `tracks/${slugify(track.title)}-${track.id.slice(0, 8)}`;

    if (track.pod_resource_url) {
      const metaRes = await solidService.fetchPodFile(track.pod_resource_url);
      if (metaRes.ok && metaRes.buffer) {
        archive.append(metaRes.buffer, { name: `${folder}/metadata.jsonld` });
      } else {
        warnings.push(`Failed to fetch metadata.jsonld for "${track.title}" (${track.pod_resource_url})`);
      }
    }

    if (track.audio_url) {
      const audioRes = await solidService.fetchPodFile(track.audio_url);
      if (audioRes.ok && audioRes.buffer) {
        archive.append(audioRes.buffer, { name: `${folder}/audio.mp3` });
      } else {
        warnings.push(`Failed to fetch audio.mp3 for "${track.title}" (${track.audio_url})`);
      }
    }

    if (track.cover_url) {
      const coverRes = await solidService.fetchPodFile(track.cover_url);
      if (coverRes.ok && coverRes.buffer) {
        archive.append(coverRes.buffer, { name: `${folder}/cover.jpg` });
      }
    }
  }

  if (warnings.length > 0) {
    archive.append(`${warnings.join('\n')}\n`, { name: 'export-warnings.txt' });
  }

  await archive.finalize();
}
