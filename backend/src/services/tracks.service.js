import * as trackRepo from '../repositories/track.repo.js';
import * as eventRepo from '../repositories/event.repo.js';
import * as userRepo from '../repositories/user.repo.js';
import * as solidService from './solid.service.js';
import * as likeService from './like.service.js';
import { metadataSchema } from '../validators/track.validator.js';
import { errors } from '../utils/errors.js';

function enrichStream(track, user) {
  let allowed = false;
  if (track.stream_access === 'free') {
    allowed = true;
  } else if (track.stream_access === 'login_required' && user) {
    allowed = true;
  } else if (track.stream_access === 'paid' && user) {
    // TODO Week 4: check purchase
    allowed = false;
  }
  return {
    ...track,
    stream_allowed: allowed,
    audio_url: allowed ? track.audio_url : null,
  };
}

export async function enrichTracks(tracks, user) {
  const withStream = tracks.map((t) => enrichStream(t, user));
  return await likeService.enrichTracksWithLikes(withStream, user);
}

export async function listTracks({ limit, offset, sort }, user) {
  const [rows, total] = await Promise.all([
    trackRepo.findPublic(limit, offset, sort),
    trackRepo.countPublic(),
  ]);
  return { tracks: await enrichTracks(rows, user), total };
}

export async function getFeed(user, { limit, offset }) {
  const [rows, total] = await Promise.all([
    trackRepo.findFeedByFollowerId(user.userId, limit, offset),
    trackRepo.countFeedByFollowerId(user.userId),
  ]);
  return { tracks: await enrichTracks(rows, user), total };
}

export async function listGenres() {
  return await trackRepo.findDistinctGenres();
}

export async function getRelatedTracks(id, limit, user) {
  const track = await trackRepo.findById(id);
  if (!track) throw errors.notFound('track_not_found', 'Track not found');

  const rows = await trackRepo.findRelatedByGenres(id, track.genre, limit);
  return await enrichTracks(rows, user);
}

export async function getTrackById(id, user) {
  const track = await trackRepo.findById(id);
  if (!track) throw errors.notFound('track_not_found', 'Track not found');
  const [enriched] = await enrichTracks([track], user);
  return enriched;
}

export async function searchTracks({ q, limit, offset }, user) {
  const trimmed = (q || '').trim();
  if (trimmed.length < 1) throw errors.validation({ reason: 'query_required' });
  const rows = await trackRepo.search(trimmed, limit, offset);
  return await enrichTracks(rows, user);
}

export async function suggestSearch(q) {
  const trimmed = (q || '').trim();
  if (trimmed.length < 1) return [];
  return await trackRepo.suggest(trimmed, 5);
}

function parseDuration(iso) {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso);
  if (!m) return null;
  const [, h, min, s] = m;
  return (
    parseInt(h || '0', 10) * 3600 +
    parseInt(min || '0', 10) * 60 +
    parseInt(s || '0', 10)
  );
}

function extractText(val, key) {
  if (!val) return null;
  const raw = typeof val === 'string' ? val : val[key];
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed || null;
}

export async function syncFromPod(podResourceUrl, user) {
  const raw = await solidService.fetchMetadata(podResourceUrl);
  const parsed = metadataSchema.safeParse(raw);
  if (!parsed.success) {
    throw errors.validation({
      reason: 'invalid_metadata',
      fields: parsed.error.errors.map((e) => ({
        path: e.path.join('.'),
        message: e.message,
      })),
    });
  }
  const meta = parsed.data;

  const normalizedOwner = meta.byArtist['@id'].replace(/\/$/, '');
  if (normalizedOwner !== user.webid) {
    throw errors.forbidden('You can only publish tracks owned by your WebID');
  }

  const dbUser = await userRepo.findById(user.userId);
  const artistName = dbUser?.display_name || user.webid;

  const genreArray = meta.genre
    ? Array.isArray(meta.genre)
      ? meta.genre
      : [meta.genre]
    : null;

  return await trackRepo.upsertFromPod({
    owner_id: user.userId,
    owner_webid: user.webid,
    pod_resource_url: podResourceUrl,
    audio_url: meta.contentUrl,
    cover_url: meta.image || null,
    title: meta.name,
    artist_name: artistName,
    description: meta.description?.trim() || null,
    genre: genreArray,
    duration_seconds: parseDuration(meta.duration),
    musicbrainz_recording_id: meta.musicbrainzRecordingId || null,
    isrc_code: meta.isrcCode?.trim() || null,
    lyrics: extractText(meta.lyrics, 'text'),
    composer: extractText(meta.composer, 'name'),
    lyricist: extractText(meta.lyricist, 'name'),
    producer: extractText(meta.producer, 'name'),
    datePublished: meta.datePublished || null,
  });
}

export async function listOwnTracks(user) {
  const rows = await trackRepo.findByOwnerId(user.userId);
  return rows.map((t) => enrichStream(t, user));
}

export async function updateTrack(id, user, updates) {
  const track = await trackRepo.findById(id);
  if (!track) throw errors.notFound('track_not_found', 'Track not found');
  if (track.owner_webid !== user.webid) {
    throw errors.forbidden('You can only edit your own tracks');
  }

  const updated = await trackRepo.updateTrack(id, updates);
  if (!updated) throw errors.validation({ reason: 'no_valid_fields' });

  return enrichStream(updated, user);
}

export async function deleteTrack(id, user) {
  const track = await trackRepo.findById(id);
  if (!track) throw errors.notFound('track_not_found', 'Track not found');
  if (track.owner_webid !== user.webid) {
    throw errors.forbidden('You can only delete your own tracks');
  }

  await trackRepo.softDelete(id);
  return { deleted: true };
}

export async function verifyTrack(id) {
  const track = await trackRepo.findById(id);
  if (!track) throw errors.notFound('track_not_found', 'Track not found');

  const head = await solidService.headResource(track.audio_url);
  if (head.status === 404 || head.status === 410) {
    await trackRepo.markDeletedStatus(id);
    return {
      id: track.id,
      status: 'deleted',
      http_status: head.status,
    };
  }

  await trackRepo.updateLastVerified(id);
  return {
    id: track.id,
    status: track.status,
    http_status: head.status,
  };
}

export async function recordPlay(id, user) {
  const track = await trackRepo.findById(id);
  if (!track) throw errors.notFound('track_not_found', 'Track not found');

  await eventRepo.recordPlay(user?.userId || null, id);
  return { recorded: true };
}

export async function getUserPlayHistory(user, limit = 5) {
  const rows = await eventRepo.findRecentPlaysByUser(user.userId, limit);
  return await enrichTracks(rows, user);
}
