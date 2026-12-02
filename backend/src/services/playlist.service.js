import * as playlistRepo from '../repositories/playlist.repo.js';
import * as trackRepo from '../repositories/track.repo.js';
import { enrichTracks } from './tracks.service.js';
import { errors } from '../utils/errors.js';

export async function createPlaylist(user, data) {
  return await playlistRepo.create({
    owner_id: user.userId,
    owner_webid: user.webid,
    name: data.name,
    description: data.description ?? null,
    visibility: data.visibility || 'private',
  });
}

export async function listMyPlaylists(user) {
  return await playlistRepo.findByOwnerId(user.userId);
}

export async function getPlaylistDetail(id, user) {
  const playlist = await playlistRepo.findById(id);
  if (!playlist) {
    throw errors.notFound('playlist_not_found', 'Playlist not found');
  }

  const isOwner = Boolean(user && playlist.owner_id === user.userId);
  if (playlist.visibility === 'private' && !isOwner) {
    throw errors.forbidden('This playlist is private');
  }

  const rawTracks = await playlistRepo.findTracksByPlaylistId(id);
  const tracks = await enrichTracks(rawTracks, user);

  return {
    ...playlist,
    is_owner: isOwner,
    track_count: tracks.length,
    tracks,
  };
}

export async function updatePlaylist(id, user, updates) {
  const playlist = await playlistRepo.findById(id);
  if (!playlist) {
    throw errors.notFound('playlist_not_found', 'Playlist not found');
  }
  if (playlist.owner_id !== user.userId) {
    throw errors.forbidden('You can only edit your own playlists');
  }

  const updated = await playlistRepo.update(id, updates);
  if (!updated) throw errors.validation({ reason: 'no_valid_fields' });
  return updated;
}

export async function deletePlaylist(id, user) {
  const playlist = await playlistRepo.findById(id);
  if (!playlist) {
    throw errors.notFound('playlist_not_found', 'Playlist not found');
  }
  if (playlist.owner_id !== user.userId) {
    throw errors.forbidden('You can only delete your own playlists');
  }

  await playlistRepo.remove(id);
  return { deleted: true };
}

export async function addTrackToPlaylist(playlistId, trackId, user) {
  const playlist = await playlistRepo.findById(playlistId);
  if (!playlist) {
    throw errors.notFound('playlist_not_found', 'Playlist not found');
  }
  if (playlist.owner_id !== user.userId) {
    throw errors.forbidden('You can only modify your own playlists');
  }

  const track = await trackRepo.findById(trackId);
  if (!track) {
    throw errors.notFound('track_not_found', 'Track not found');
  }

  const added = await playlistRepo.addTrack(playlistId, trackId);
  if (!added) {
    throw errors.conflict('already_in_playlist', 'Track is already in this playlist');
  }

  return added;
}

export async function removeTrackFromPlaylist(playlistId, trackId, user) {
  const playlist = await playlistRepo.findById(playlistId);
  if (!playlist) {
    throw errors.notFound('playlist_not_found', 'Playlist not found');
  }
  if (playlist.owner_id !== user.userId) {
    throw errors.forbidden('You can only modify your own playlists');
  }

  const removed = await playlistRepo.removeTrack(playlistId, trackId);
  if (!removed) {
    throw errors.notFound('track_not_in_playlist', 'Track is not in this playlist');
  }

  return { removed: true };
}
