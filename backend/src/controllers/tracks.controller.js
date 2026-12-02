import * as tracksService from '../services/tracks.service.js';
import { ok } from '../utils/response.js';

export async function listTracks(req, res, next) {
  try {
    const { limit, offset, sort } = req.query;
    const { tracks, total } = await tracksService.listTracks(
      { limit, offset, sort },
      req.user,
    );
    ok(res, tracks, { total, limit, offset });
  } catch (err) {
    next(err);
  }
}

export async function getFeed(req, res, next) {
  try {
    const { limit, offset } = req.query;
    const { tracks, total } = await tracksService.getFeed(req.user, {
      limit,
      offset,
    });
    ok(res, tracks, { total, limit, offset });
  } catch (err) {
    next(err);
  }
}

export async function listGenres(_req, res, next) {
  try {
    const genres = await tracksService.listGenres();
    ok(res, genres, { total: genres.length });
  } catch (err) {
    next(err);
  }
}

export async function getRelatedTracks(req, res, next) {
  try {
    const { limit } = req.query;
    const tracks = await tracksService.getRelatedTracks(
      req.params.id,
      limit,
      req.user,
    );
    ok(res, tracks, { total: tracks.length, limit });
  } catch (err) {
    next(err);
  }
}

export async function getTrackById(req, res, next) {
  try {
    const track = await tracksService.getTrackById(req.params.id, req.user);
    ok(res, track);
  } catch (err) {
    next(err);
  }
}

export async function searchTracks(req, res, next) {
  try {
    const { q, limit, offset } = req.query;
    const tracks = await tracksService.searchTracks({ q, limit, offset }, req.user);
    ok(res, tracks, { query: q, count: tracks.length });
  } catch (err) {
    next(err);
  }
}

export async function suggestSearch(req, res, next) {
  try {
    const { q } = req.query;
    const suggestions = await tracksService.suggestSearch(q);
    ok(res, suggestions);
  } catch (err) {
    next(err);
  }
}

export async function syncTrack(req, res, next) {
  try {
    const { pod_resource_url } = req.body;
    const track = await tracksService.syncFromPod(pod_resource_url, req.user);
    res.status(201).json({ data: track });
  } catch (err) {
    next(err);
  }
}

export async function listMine(req, res, next) {
  try {
    const tracks = await tracksService.listOwnTracks(req.user);
    ok(res, tracks, { total: tracks.length });
  } catch (err) {
    next(err);
  }
}

export async function updateTrack(req, res, next) {
  try {
    const track = await tracksService.updateTrack(
      req.params.id,
      req.user,
      req.body,
    );
    ok(res, track);
  } catch (err) {
    next(err);
  }
}

export async function deleteTrack(req, res, next) {
  try {
    const result = await tracksService.deleteTrack(req.params.id, req.user);
    ok(res, result);
  } catch (err) {
    next(err);
  }
}

export async function verifyTrack(req, res, next) {
  try {
    const result = await tracksService.verifyTrack(req.params.id);
    ok(res, result);
  } catch (err) {
    next(err);
  }
}

export async function recordPlay(req, res, next) {
  try {
    const result = await tracksService.recordPlay(req.params.id, req.user);
    res.status(201).json({ data: result });
  } catch (err) {
    next(err);
  }
}
