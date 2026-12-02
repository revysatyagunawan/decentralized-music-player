import * as playlistService from '../services/playlist.service.js';
import { ok, created } from '../utils/response.js';

export async function createPlaylist(req, res, next) {
  try {
    const playlist = await playlistService.createPlaylist(req.user, req.body);
    created(res, playlist);
  } catch (err) {
    next(err);
  }
}

export async function listMine(req, res, next) {
  try {
    const playlists = await playlistService.listMyPlaylists(req.user);
    ok(res, playlists, { total: playlists.length });
  } catch (err) {
    next(err);
  }
}

export async function getById(req, res, next) {
  try {
    const playlist = await playlistService.getPlaylistDetail(req.params.id, req.user);
    ok(res, playlist);
  } catch (err) {
    next(err);
  }
}

export async function updatePlaylist(req, res, next) {
  try {
    const playlist = await playlistService.updatePlaylist(
      req.params.id,
      req.user,
      req.body,
    );
    ok(res, playlist);
  } catch (err) {
    next(err);
  }
}

export async function deletePlaylist(req, res, next) {
  try {
    const result = await playlistService.deletePlaylist(req.params.id, req.user);
    ok(res, result);
  } catch (err) {
    next(err);
  }
}

export async function addTrack(req, res, next) {
  try {
    const result = await playlistService.addTrackToPlaylist(
      req.params.id,
      req.body.track_id,
      req.user,
    );
    created(res, result);
  } catch (err) {
    next(err);
  }
}

export async function removeTrack(req, res, next) {
  try {
    const result = await playlistService.removeTrackFromPlaylist(
      req.params.id,
      req.params.trackId,
      req.user,
    );
    ok(res, result);
  } catch (err) {
    next(err);
  }
}
