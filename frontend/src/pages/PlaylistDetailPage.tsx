import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, PlaylistDetail, Track } from '../api';
import { usePlayer } from '../contexts/PlayerContext';
import { useToast } from '../contexts/ToastContext';
import { LikeButton } from '../components/LikeButton';

function formatDuration(sec: number | null): string {
  if (!sec) return '--:--';
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

export function PlaylistDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { playQueue, playTrack, currentTrack, isPlaying } = usePlayer();

  const [playlist, setPlaylist] = useState<PlaylistDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editVisibility, setEditVisibility] = useState<'private' | 'public' | 'unlisted'>('private');
  const [saving, setSaving] = useState(false);

  async function load() {
    if (!id) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.get(`/api/playlists/${id}`);
      const data: PlaylistDetail = res.data.data;
      setPlaylist(data);
      setEditName(data.name);
      setEditDescription(data.description || '');
      setEditVisibility(data.visibility);
    } catch (err: any) {
      setPlaylist(null);
      setErrorMsg(err.response?.data?.message || 'PLAYLIST NOT FOUND.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [id]);

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!playlist || saving || !editName.trim()) return;
    setSaving(true);
    try {
      const res = await api.patch(`/api/playlists/${playlist.id}`, {
        name: editName.trim(),
        description: editDescription.trim() || null,
        visibility: editVisibility,
      });
      setPlaylist({ ...playlist, ...res.data.data });
      setEditing(false);
      showToast('Playlist updated');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update playlist', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePlaylist() {
    if (!playlist) return;
    if (!confirm(`Delete playlist "${playlist.name}"?`)) return;
    try {
      await api.delete(`/api/playlists/${playlist.id}`);
      showToast('Playlist deleted');
      navigate('/playlists');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to delete playlist', 'error');
    }
  }

  async function handleRemoveTrack(track: Track) {
    if (!playlist) return;
    try {
      await api.delete(`/api/playlists/${playlist.id}/tracks/${track.id}`);
      const nextTracks = playlist.tracks.filter((t) => t.id !== track.id);
      setPlaylist({
        ...playlist,
        tracks: nextTracks,
        track_count: nextTracks.length,
      });
      showToast('Removed from playlist');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to remove track', 'error');
    }
  }

  function handleLikeUpdate(trackId: string, newCount: number, newLiked: boolean) {
    if (!playlist) return;
    setPlaylist({
      ...playlist,
      tracks: playlist.tracks.map((t) =>
        t.id === trackId ? { ...t, like_count: newCount, is_liked: newLiked } : t,
      ),
    });
  }

  function handlePlayAll() {
    if (!playlist || playlist.tracks.length === 0) return;
    playQueue(playlist.tracks, 0);
  }

  function handlePlayFromIndex(index: number) {
    if (!playlist) return;
    const target = playlist.tracks[index];
    if (!target || !target.stream_allowed || !target.audio_url) return;

    if (currentTrack?.id === target.id) {
      playTrack(target);
      return;
    }

    const playable = playlist.tracks.filter((t) => t.stream_allowed && t.audio_url);
    const startIdx = playable.findIndex((t) => t.id === target.id);
    if (startIdx !== -1) {
      playQueue(playable, startIdx);
    }
  }

  if (loading) {
    return <div className="p-4 text-zinc-500 font-mono text-xs">FETCHING...</div>;
  }

  if (!playlist) {
    return (
      <div className="p-4 text-zinc-500 font-mono text-xs">
        {(errorMsg || 'PLAYLIST NOT FOUND.').toUpperCase()}
      </div>
    );
  }

  const playableCount = playlist.tracks.filter((t) => t.stream_allowed && t.audio_url).length;

  return (
    <div className="flex flex-col h-full min-w-0">
      <div className="min-h-[36px] md:h-8 border-b border-zinc-800 flex items-center px-3 md:px-4 text-[10px] font-mono text-zinc-500 tracking-widest shrink-0">
        PLAYLIST DETAIL
      </div>

      <div className="flex-1 overflow-y-auto p-4 md:p-6">
        <button
          type="button"
          onClick={() => navigate('/playlists')}
          className="min-h-[44px] md:min-h-0 inline-flex items-center text-[11px] md:text-[10px] font-mono text-zinc-500 hover:text-accent mb-4 md:mb-6 transition-colors"
        >
          ← BACK TO PLAYLISTS
        </button>

        {/* Header */}
        <div className="border-b border-zinc-800 pb-5 md:pb-6 mb-5 md:mb-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-zinc-500 tracking-widest mb-2">
                <span>PLAYLIST</span>
                <span>·</span>
                <span className="border border-zinc-800 px-1.5 py-0.5 text-zinc-400">
                  {playlist.visibility.toUpperCase()}
                </span>
                <span>·</span>
                <span>{playlist.track_count} TRACKS</span>
              </div>

              <h1 className="text-xl md:text-2xl font-bold text-zinc-100 leading-tight mb-1 break-words">
                {playlist.name}
              </h1>

              <div className="text-xs font-mono text-zinc-500 mb-3 truncate">
                BY{' '}
                <Link
                  to={`/artists/${encodeURIComponent(playlist.owner_webid)}`}
                  className="text-zinc-300 hover:text-accent transition-colors"
                >
                  {playlist.owner_name || playlist.owner_webid}
                </Link>
              </div>

              {playlist.description && (
                <p className="text-xs text-zinc-400 max-w-2xl leading-relaxed break-words mb-4">
                  {playlist.description}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 mt-4">
                <button
                  type="button"
                  onClick={handlePlayAll}
                  disabled={playableCount === 0}
                  className="min-h-[44px] md:min-h-[36px] text-[11px] font-mono bg-zinc-50 text-zinc-950 hover:bg-accent hover:text-white disabled:opacity-30 disabled:cursor-not-allowed px-5 py-2 font-bold tracking-widest transition-colors"
                >
                  &gt; PLAY ALL
                </button>

                {playlist.is_owner && (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditing((v) => !v)}
                      className={`min-h-[44px] md:min-h-[36px] text-[11px] font-mono border px-4 py-2 font-bold tracking-widest transition-colors ${
                        editing
                          ? 'border-accent text-accent'
                          : 'border-zinc-800 text-zinc-300 hover:border-accent hover:text-accent'
                      }`}
                    >
                      {editing ? 'CLOSE EDIT' : 'EDIT'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDeletePlaylist}
                      className="min-h-[44px] md:min-h-[36px] text-[11px] font-mono border border-zinc-800 text-zinc-400 hover:border-accent hover:text-accent px-4 py-2 font-bold tracking-widest transition-colors"
                    >
                      DELETE
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {editing && playlist.is_owner && (
            <form
              onSubmit={handleSaveEdit}
              className="mt-5 max-w-lg border border-zinc-800 p-4 bg-zinc-900/30 flex flex-col gap-3"
            >
              <div>
                <label className="text-[9px] font-mono text-zinc-500 block mb-1 tracking-widest">
                  NAME
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  className="w-full min-h-[44px] md:min-h-[36px] bg-transparent border border-zinc-800 text-sm md:text-xs px-3 py-2 outline-none focus:border-zinc-400 text-zinc-100"
                />
              </div>
              <div>
                <label className="text-[9px] font-mono text-zinc-500 block mb-1 tracking-widest">
                  DESCRIPTION
                </label>
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  rows={2}
                  className="w-full bg-transparent border border-zinc-800 text-sm md:text-xs px-3 py-2 outline-none focus:border-zinc-400 text-zinc-100 resize-none"
                />
              </div>
              <div>
                <label className="text-[9px] font-mono text-zinc-500 block mb-1 tracking-widest">
                  VISIBILITY
                </label>
                <select
                  value={editVisibility}
                  onChange={(e) =>
                    setEditVisibility(e.target.value as 'private' | 'public' | 'unlisted')
                  }
                  className="w-full min-h-[44px] md:min-h-[36px] bg-zinc-950 border border-zinc-800 text-xs font-mono px-3 py-2 outline-none focus:border-zinc-400 text-zinc-200"
                >
                  <option value="private">PRIVATE</option>
                  <option value="public">PUBLIC</option>
                  <option value="unlisted">UNLISTED</option>
                </select>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="flex-1 min-h-[44px] md:min-h-[36px] text-[10px] font-mono border border-zinc-800 text-zinc-400 hover:border-zinc-600 py-2 tracking-widest transition-colors"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 min-h-[44px] md:min-h-[36px] text-[10px] font-mono bg-zinc-50 text-zinc-950 hover:bg-accent hover:text-white disabled:opacity-30 py-2 font-bold tracking-widest transition-colors"
                >
                  {saving ? 'SAVING...' : 'SAVE'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Track list */}
        {playlist.tracks.length === 0 ? (
          <div className="border border-zinc-800 p-6 md:p-8 text-center font-mono text-xs text-zinc-500 max-w-3xl">
            NO TRACKS IN THIS PLAYLIST YET.
            <br />
            <span className="text-zinc-700 text-[11px]">
              Browse Library and click &quot;+ PLAYLIST&quot; on tracks to add them.
            </span>
          </div>
        ) : (
          <div className="max-w-3xl border border-zinc-800">
            {playlist.tracks.map((t, i) => {
              const isCurrent = currentTrack?.id === t.id;
              const canPlay = Boolean(t.stream_allowed && t.audio_url);

              return (
                <div
                  key={t.id}
                  onClick={() => canPlay && handlePlayFromIndex(i)}
                  className={`group flex flex-col sm:flex-row sm:items-center gap-3 p-3 transition-colors ${
                    i < playlist.tracks.length - 1 ? 'border-b border-zinc-800' : ''
                  } ${
                    canPlay
                      ? 'cursor-pointer hover:bg-zinc-900/60'
                      : 'cursor-not-allowed opacity-60'
                  } ${isCurrent ? 'bg-zinc-900/70' : ''}`}
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <span className="w-5 sm:w-6 text-right font-mono text-[10px] text-zinc-600 shrink-0">
                      {String(i + 1).padStart(2, '0')}
                    </span>

                    <div className="w-12 h-12 bg-zinc-900 border border-zinc-800 relative flex items-center justify-center shrink-0 overflow-hidden">
                      {t.cover_url ? (
                        <img
                          src={t.cover_url}
                          alt={t.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-zinc-700 font-mono text-xs font-bold">
                          {t.title.substring(0, 2).toUpperCase()}
                        </span>
                      )}

                      {isCurrent && isPlaying && (
                        <div className="absolute top-0 right-0 bg-accent text-white text-[9px] font-mono px-1">
                          ▶
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <Link
                        to={`/tracks/${t.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className={`font-bold text-sm leading-tight truncate block hover:text-accent transition-colors ${
                          isCurrent ? 'text-accent' : 'text-zinc-100'
                        }`}
                      >
                        {t.title}
                      </Link>
                      <div className="flex items-center gap-1.5 mt-0.5 text-[10px] font-mono text-zinc-500 min-w-0">
                        <Link
                          to={`/artists/${encodeURIComponent(t.owner_webid)}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-zinc-400 hover:text-accent truncate transition-colors"
                        >
                          {t.artist_name}
                        </Link>
                        <span className="shrink-0">·</span>
                        <span className="truncate">
                          {(t.genre?.[0] || 'UNKNOWN').toUpperCase()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-3 shrink-0 font-mono text-[10px] text-zinc-500 pt-2 sm:pt-0 border-t sm:border-t-0 border-zinc-800/70">
                    <div className="flex items-center gap-3">
                      <LikeButton
                        trackId={t.id}
                        likeCount={t.like_count}
                        isLiked={t.is_liked}
                        onUpdate={(c, l) => handleLikeUpdate(t.id, c, l)}
                      />
                      <span className="w-10 text-right">{formatDuration(t.duration_seconds)}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {canPlay && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePlayFromIndex(i);
                          }}
                          className={`min-h-[44px] sm:min-h-[32px] px-3 sm:px-2 py-1 border text-[10px] font-mono tracking-widest transition-colors ${
                            isCurrent && isPlaying
                              ? 'bg-accent text-white border-accent'
                              : 'border-zinc-800 text-zinc-400 hover:border-accent hover:text-accent'
                          }`}
                        >
                          {isCurrent && isPlaying ? 'PAUSE' : 'PLAY'}
                        </button>
                      )}

                      {playlist.is_owner && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveTrack(t);
                          }}
                          className="min-h-[44px] sm:min-h-[32px] px-3 sm:px-2 py-1 border border-zinc-800 text-zinc-500 hover:border-accent hover:text-accent text-[10px] font-mono tracking-widest transition-colors"
                          title="Remove from playlist"
                        >
                          REMOVE
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
