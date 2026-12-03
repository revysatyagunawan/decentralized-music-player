import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api, Track, Comment } from '../api';
import { usePlayer } from '../contexts/PlayerContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { LikeButton } from '../components/LikeButton';
import { CommentList } from '../components/comments/CommentList';
import { CommentForm } from '../components/comments/CommentForm';
import { AddToPlaylistModal } from '../components/AddToPlaylistModal';

function formatDuration(sec: number | null): string {
  if (!sec) return '--:--';
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

function formatReleaseDate(raw?: string | null): string | null {
  if (!raw) return null;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(raw);
  return match ? match[1] : raw;
}

export function TrackDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { playTrack, addToQueue, currentTrack, isPlaying } = usePlayer();
  const [track, setTrack] = useState<Track | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([
      api.get(`/api/tracks/${id}`),
      api.get(`/api/tracks/${id}/comments`),
    ])
      .then(([trackRes, commentsRes]) => {
        setTrack(trackRes.data.data);
        setComments(commentsRes.data.data);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <div className="p-4 text-zinc-500 font-mono text-xs">FETCHING...</div>;
  }

  if (!track) {
    return <div className="p-4 text-zinc-500 font-mono text-xs">TRACK NOT FOUND.</div>;
  }

  const isCurrent = currentTrack?.id === track.id;
  const canPlay = track.stream_allowed && track.audio_url;
  const releaseDate = formatReleaseDate(track.released_at);
  const creditEntries = [
    track.composer ? { label: 'COMPOSER', value: track.composer } : null,
    track.lyricist ? { label: 'LYRICIST', value: track.lyricist } : null,
    track.producer ? { label: 'PRODUCER', value: track.producer } : null,
  ].filter((item): item is { label: string; value: string } => item !== null);

  function handlePlay() {
    if (canPlay && track) playTrack(track);
  }

  async function handleShare() {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Link copied!');
    } catch {
      const el = document.createElement('textarea');
      el.value = url;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      el.remove();
      showToast('Link copied!');
    }
  }

  function handleLikeUpdate(newCount: number, newLiked: boolean) {
    if (!track) return;
    setTrack({ ...track, like_count: newCount, is_liked: newLiked });
  }

  function handleCommentCreated(c: Comment) {
    setComments([c, ...comments]);
  }

  function handleCommentDeleted(commentId: string) {
    setComments(comments.filter((c) => c.id !== commentId));
  }

  return (
    <div className="flex flex-col h-full min-w-0">
      <div className="min-h-[36px] md:h-8 border-b border-zinc-800 flex items-center px-3 md:px-4 text-[10px] font-mono text-zinc-500 tracking-widest shrink-0">
        TRACK DETAIL
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="p-4 md:p-6">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="min-h-[44px] md:min-h-0 inline-flex items-center text-[11px] md:text-[10px] font-mono text-zinc-500 hover:text-accent mb-4 md:mb-6 transition-colors"
          >
            ← BACK
          </button>

          {/* Header: stacked vertically on Mobile, side-by-side on md+ */}
          <div className="flex flex-col md:flex-row gap-5 md:gap-6 mb-6 md:mb-8">
            {/* Cover */}
            <div
              onClick={() => canPlay && handlePlay()}
              className={`group relative w-full max-w-[260px] mx-auto md:mx-0 md:w-48 md:h-48 aspect-square bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0 overflow-hidden ${
                canPlay ? 'cursor-pointer' : ''
              }`}
            >
              {track.cover_url ? (
                <img
                  src={track.cover_url}
                  alt={track.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-zinc-700 font-mono text-5xl font-bold">
                  {track.title.substring(0, 2).toUpperCase()}
                </span>
              )}

              <div className="hidden md:flex absolute inset-0 bg-black/75 opacity-0 group-hover:opacity-100 flex-col items-center justify-center gap-1.5 transition-opacity">
                {canPlay && (
                  <span className="text-white font-mono text-xs border border-white px-3 py-1">
                    {isCurrent && isPlaying ? 'PAUSE' : 'PLAY'}
                  </span>
                )}
                {canPlay && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      addToQueue(track);
                    }}
                    className="text-zinc-200 hover:bg-accent hover:border-accent hover:text-white font-mono text-[10px] border border-zinc-500 px-2.5 py-0.5 tracking-widest transition-colors"
                  >
                    + QUEUE
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowPlaylistModal(true);
                  }}
                  className="text-zinc-200 hover:bg-accent hover:border-accent hover:text-white font-mono text-[10px] border border-zinc-500 px-2.5 py-0.5 tracking-widest transition-colors"
                >
                  + PLAYLIST
                </button>
              </div>
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0 flex flex-col">
              <div className="text-[10px] font-mono text-zinc-500 tracking-widest mb-1.5 md:mb-2">
                TRACK
              </div>
              <h1 className="text-xl md:text-2xl font-bold text-zinc-100 mb-1 leading-tight break-words">
                {track.title}
              </h1>

              <Link
                to={`/artists/${encodeURIComponent(track.owner_webid)}`}
                className="text-sm text-zinc-400 hover:text-accent transition-colors mb-3 inline-block truncate"
              >
                {track.artist_name}
              </Link>

              {track.description && (
                <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap break-words mb-4 max-w-2xl select-text">
                  {track.description}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] font-mono text-zinc-500 mb-5 md:mb-6">
                <span>{(track.genre?.[0] || 'UNKNOWN').toUpperCase()}</span>
                <span>·</span>
                <span>{formatDuration(track.duration_seconds)}</span>
                {releaseDate && (
                  <>
                    <span>·</span>
                    <span>{releaseDate}</span>
                  </>
                )}
                {track.isrc_code && (
                  <>
                    <span>·</span>
                    <span>ISRC: {track.isrc_code}</span>
                  </>
                )}
                <span>·</span>
                <LikeButton
                  trackId={track.id}
                  likeCount={track.like_count}
                  isLiked={track.is_liked}
                  onUpdate={handleLikeUpdate}
                />
              </div>

              {/* Play / Gating + Queue + Playlist + Share */}
              <div className="flex flex-wrap items-stretch sm:items-start gap-2">
                {canPlay ? (
                  <>
                    <button
                      type="button"
                      onClick={handlePlay}
                      className="min-h-[44px] text-[11px] font-mono bg-zinc-50 text-zinc-950 hover:bg-accent hover:text-white px-5 md:px-6 py-2 font-bold tracking-widest transition-colors"
                    >
                      {isCurrent && isPlaying ? '|| PAUSE' : '> PLAY'}
                    </button>
                    <button
                      type="button"
                      onClick={() => addToQueue(track)}
                      className="min-h-[44px] text-[11px] font-mono border border-zinc-800 text-zinc-300 hover:border-accent hover:text-accent px-4 py-2 font-bold tracking-widest transition-colors"
                    >
                      + QUEUE
                    </button>
                  </>
                ) : (
                  <div className="flex flex-col gap-2 items-start w-full sm:w-auto">
                    <div className="text-[11px] font-mono text-accent border border-accent px-4 py-2.5 tracking-widest">
                      {track.stream_access === 'login_required'
                        ? 'LOGIN REQUIRED TO PLAY'
                        : 'PURCHASE REQUIRED TO PLAY'}
                    </div>
                    {!user && track.stream_access === 'login_required' && (
                      <div className="text-[10px] font-mono text-zinc-600">
                        Login via the menu to unlock this track.
                      </div>
                    )}
                    {track.stream_access === 'paid' && (
                      <div className="text-[10px] font-mono text-zinc-600">
                        Purchase flow coming Week 3.
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowPlaylistModal(true)}
                  className="min-h-[44px] text-[11px] font-mono border border-zinc-800 text-zinc-300 hover:border-accent hover:text-accent px-4 py-2 font-bold tracking-widest transition-colors"
                >
                  + PLAYLIST
                </button>

                <button
                  type="button"
                  onClick={handleShare}
                  className="min-h-[44px] text-[11px] font-mono border border-zinc-800 text-zinc-300 hover:border-accent hover:text-accent px-4 py-2 font-bold tracking-widest transition-colors"
                >
                  SHARE
                </button>
              </div>
            </div>
          </div>

          {/* Credits */}
          {creditEntries.length > 0 && (
            <div className="border-t border-zinc-800 pt-5 md:pt-6 mb-6 md:mb-8">
              <div className="text-[10px] font-mono text-zinc-500 tracking-widest mb-3">
                CREDITS
              </div>
              <div className="border border-zinc-800 bg-zinc-800 gap-px grid grid-cols-1 sm:grid-cols-3">
                {creditEntries.map((entry) => (
                  <div key={entry.label} className="p-3 bg-zinc-950 min-w-0">
                    <div className="text-[9px] font-mono text-zinc-500 tracking-widest mb-1">
                      {entry.label}
                    </div>
                    <div className="text-xs font-mono text-zinc-200 break-words select-text">
                      {entry.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Lyrics (collapsible) */}
          {track.lyrics && (
            <div className="border-t border-zinc-800 pt-5 md:pt-6 mb-6 md:mb-8">
              <details className="border border-zinc-800 bg-zinc-950">
                <summary className="min-h-[44px] flex items-center cursor-pointer px-4 py-3 text-[10px] font-mono font-bold text-zinc-300 hover:text-[#e8a44a] tracking-widest select-none transition-colors">
                  LYRICS
                </summary>
                <div className="border-t border-zinc-800 px-4 py-4 text-xs font-mono text-zinc-300 whitespace-pre-wrap break-words leading-relaxed select-text">
                  {track.lyrics}
                </div>
              </details>
            </div>
          )}

          {/* Comments */}
          <div className="border-t border-zinc-800 pt-5 md:pt-6">
            <div className="text-[10px] font-mono text-zinc-500 tracking-widest mb-4">
              COMMENTS ({comments.length})
            </div>

            <div className="mb-6">
              <CommentForm trackId={track.id} onCreated={handleCommentCreated} />
            </div>

            <CommentList comments={comments} onDelete={handleCommentDeleted} />
          </div>
        </div>
      </div>

      {showPlaylistModal && (
        <AddToPlaylistModal
          track={track}
          onClose={() => setShowPlaylistModal(false)}
        />
      )}
    </div>
  );
}
