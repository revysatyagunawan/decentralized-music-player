import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, Track } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { usePlayer } from '../contexts/PlayerContext';
import { LikeButton } from '../components/LikeButton';

function formatDuration(sec: number | null): string {
  if (!sec) return '--:--';
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toISOString().slice(0, 10);
  } catch {
    return '';
  }
}

export function FeedPage() {
  const { user, isLoading } = useAuth();
  const { playTrack, currentTrack, isPlaying } = usePlayer();
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);

  async function loadFeed() {
    if (!user) return;
    setLoading(true);
    try {
      const res = await api.get('/api/feed');
      setTracks(res.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadFeed();
  }, [user]);

  useEffect(() => {
    const handler = () => loadFeed();
    window.addEventListener('tracks:refresh', handler);
    return () => window.removeEventListener('tracks:refresh', handler);
  }, [user]);

  function handleLikeUpdate(trackId: string, newCount: number, newLiked: boolean) {
    setTracks((prev) =>
      prev.map((t) =>
        t.id === trackId ? { ...t, like_count: newCount, is_liked: newLiked } : t,
      ),
    );
  }

  if (isLoading) {
    return <div className="p-4 text-zinc-500 font-mono text-xs">LOADING...</div>;
  }

  if (!user) {
    return (
      <div className="flex flex-col h-full">
        <div className="min-h-[36px] md:h-8 border-b border-zinc-800 flex items-center px-3 md:px-4 text-[10px] font-mono text-zinc-500 tracking-widest shrink-0">
          FEED / LAST 30 DAYS
        </div>
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="text-zinc-500 font-mono text-xs text-center leading-relaxed">
            LOGIN REQUIRED.
            <br />
            <span className="text-zinc-700">
              Connect your Pod to follow artists and see their new tracks.
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-w-0">
      <div className="min-h-[44px] md:h-8 border-b border-zinc-800 flex items-center justify-between gap-2 px-3 md:px-4 text-[10px] font-mono text-zinc-500 tracking-widest shrink-0">
        <span className="truncate">FEED / FOLLOWING (30D)</span>
        <button
          type="button"
          onClick={loadFeed}
          className="min-h-[44px] md:min-h-0 px-2 text-zinc-500 hover:text-accent transition-colors shrink-0"
        >
          REFRESH
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 md:p-4">
        {loading ? (
          <div className="text-zinc-500 font-mono text-xs">FETCHING FEED...</div>
        ) : tracks.length === 0 ? (
          <div className="border border-zinc-800 p-6 text-center font-mono text-xs text-zinc-500 leading-relaxed max-w-2xl">
            NO NEW TRACKS IN THE LAST 30 DAYS.
            <br />
            <span className="text-zinc-700 text-[11px]">
              Follow artists in the Library to populate your feed.
            </span>
          </div>
        ) : (
          <div className="max-w-3xl border border-zinc-800">
            {tracks.map((t, i) => {
              const isCurrent = currentTrack?.id === t.id;
              const canPlay = Boolean(t.stream_allowed && t.audio_url);

              return (
                <div
                  key={t.id}
                  onClick={() => canPlay && playTrack(t)}
                  className={`group flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 p-3 transition-colors ${
                    i < tracks.length - 1 ? 'border-b border-zinc-800' : ''
                  } ${canPlay ? 'cursor-pointer hover:bg-zinc-900/60' : 'cursor-not-allowed opacity-60'} ${
                    isCurrent ? 'bg-zinc-900/70' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    {/* Cover */}
                    <div className="w-14 h-14 bg-zinc-900 border border-zinc-800 relative flex items-center justify-center shrink-0 overflow-hidden">
                      {t.cover_url ? (
                        <img
                          src={t.cover_url}
                          alt={t.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-zinc-700 font-mono text-sm font-bold">
                          {t.title.substring(0, 2).toUpperCase()}
                        </span>
                      )}

                      {canPlay && (
                        <div className="hidden md:flex absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 items-center justify-center transition-opacity">
                          <span className="text-white font-mono text-[10px] border border-white px-1.5 py-0.5">
                            {isCurrent && isPlaying ? '||' : '>'}
                          </span>
                        </div>
                      )}

                      {isCurrent && isPlaying && (
                        <div className="absolute top-0 right-0 bg-accent text-white text-[9px] font-mono px-1">
                          ▶
                        </div>
                      )}
                    </div>

                    {/* Title & Artist */}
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
                      <Link
                        to={`/artists/${encodeURIComponent(t.owner_webid)}`}
                        onClick={(e) => e.stopPropagation()}
                        className="text-xs text-zinc-400 hover:text-accent truncate block mt-0.5 transition-colors"
                      >
                        {t.artist_name}
                      </Link>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 font-mono text-[10px] text-zinc-600">
                        <span className="truncate">{(t.genre?.[0] || 'UNKNOWN').toUpperCase()}</span>
                        <span>·</span>
                        <span>{formatDate(t.created_at)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Metadata & Actions */}
                  <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 shrink-0 font-mono text-[10px] text-zinc-500 pt-2 sm:pt-0 border-t sm:border-t-0 border-zinc-800/70">
                    <div className="flex items-center gap-3">
                      <LikeButton
                        trackId={t.id}
                        likeCount={t.like_count}
                        isLiked={t.is_liked}
                        onUpdate={(c, l) => handleLikeUpdate(t.id, c, l)}
                      />
                      <span className="w-10 text-right">{formatDuration(t.duration_seconds)}</span>
                    </div>
                    {canPlay && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          playTrack(t);
                        }}
                        className={`min-h-[44px] sm:min-h-[32px] px-4 sm:px-2.5 py-1 border text-[10px] font-mono tracking-widest transition-colors ${
                          isCurrent && isPlaying
                            ? 'bg-accent text-white border-accent'
                            : 'border-zinc-800 text-zinc-400 hover:border-accent hover:text-accent'
                        }`}
                      >
                        {isCurrent && isPlaying ? 'PAUSE' : 'PLAY'}
                      </button>
                    )}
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
