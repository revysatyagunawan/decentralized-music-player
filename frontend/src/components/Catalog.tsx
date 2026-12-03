import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, Track } from '../api';
import { usePlayer } from '../contexts/PlayerContext';
import { LikeButton } from './LikeButton';
import { AddToPlaylistModal } from './AddToPlaylistModal';

interface Props {
  searchQuery: string;
}

export function Catalog({ searchQuery }: Props) {
  const navigate = useNavigate();
  const [tracks, setTracks] = useState<Track[]>([]);
  const [genres, setGenres] = useState<string[]>([]);
  const [selectedGenre, setSelectedGenre] = useState<string | null>(null);
  const [playlistModalTrack, setPlaylistModalTrack] = useState<Track | null>(null);
  const [loading, setLoading] = useState(true);
  const { playTrack, addToQueue, currentTrack, isPlaying } = usePlayer();

  async function load() {
    setLoading(true);
    try {
      const trimmed = searchQuery.trim();
      const endpoint = trimmed
        ? `/api/search?q=${encodeURIComponent(trimmed)}`
        : '/api/tracks';
      const [tracksRes, genresRes] = await Promise.all([
        api.get(endpoint),
        api.get('/api/genres'),
      ]);
      setTracks(tracksRes.data.data);
      setGenres(genresRes.data.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [searchQuery]);

  useEffect(() => {
    const handler = () => load();
    window.addEventListener('tracks:refresh', handler);
    return () => window.removeEventListener('tracks:refresh', handler);
  }, []);

  function handleLikeUpdate(trackId: string, newCount: number, newLiked: boolean) {
    setTracks((prev) =>
      prev.map((t) =>
        t.id === trackId ? { ...t, like_count: newCount, is_liked: newLiked } : t,
      ),
    );
  }

  if (loading) return <div className="text-zinc-500 font-mono text-xs">FETCHING...</div>;

  const filteredTracks = selectedGenre
    ? tracks.filter((t) =>
        t.genre?.some((g) => g.trim().toLowerCase() === selectedGenre.toLowerCase()),
      )
    : tracks;

  return (
    <div className="w-full min-w-0">
      {/* Genre filter bar: horizontal scroll on mobile, wrap on md+ */}
      {genres.length > 0 && (
        <div className="flex overflow-x-auto md:flex-wrap items-center gap-1.5 mb-4 pb-3 border-b border-zinc-800">
          <button
            type="button"
            onClick={() => setSelectedGenre(null)}
            className={`shrink-0 min-h-[44px] md:min-h-[32px] text-[10px] font-mono tracking-widest px-3 md:px-2.5 py-1 border transition-colors ${
              selectedGenre === null
                ? 'bg-accent text-white border-accent font-bold'
                : 'bg-transparent text-zinc-400 border-zinc-800 hover:border-zinc-500 hover:text-zinc-100'
            }`}
          >
            [ ALL ]
          </button>
          {genres.map((g) => {
            const active = selectedGenre?.toLowerCase() === g.toLowerCase();
            return (
              <button
                key={g}
                type="button"
                onClick={() => setSelectedGenre(active ? null : g)}
                className={`shrink-0 min-h-[44px] md:min-h-[32px] text-[10px] font-mono tracking-widest px-3 md:px-2.5 py-1 border transition-colors ${
                  active
                    ? 'bg-accent text-white border-accent font-bold'
                    : 'bg-transparent text-zinc-400 border-zinc-800 hover:border-zinc-500 hover:text-zinc-100'
                }`}
              >
                [ {g.toUpperCase()} ]
              </button>
            );
          })}
        </div>
      )}

      {filteredTracks.length === 0 ? (
        <div className="text-zinc-500 font-mono text-xs leading-relaxed">
          {selectedGenre
            ? `NO TRACKS IN GENRE "${selectedGenre.toUpperCase()}".`
            : searchQuery
            ? `NO RESULTS FOR "${searchQuery.toUpperCase()}".`
            : 'NO TRACKS FOUND.'}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 md:gap-3">
          {filteredTracks.map((t) => {
            const isCurrent = currentTrack?.id === t.id;
            const canPlay = t.stream_allowed && t.audio_url;

            return (
              <div
                key={t.id}
                onClick={() => canPlay && playTrack(t)}
                className={`
                  group flex flex-col border p-1.5 md:p-1 min-w-0 transition-colors
                  ${canPlay ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}
                  ${isCurrent ? 'bg-zinc-900/50 border-zinc-700' : 'border-zinc-900 md:border-transparent hover:border-zinc-700'}
                `}
              >
                <div className="w-full aspect-square bg-zinc-900 border border-zinc-800 relative flex items-center justify-center overflow-hidden">
                  {t.cover_url ? (
                    <img
                      src={t.cover_url}
                      alt={t.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-zinc-700 font-mono text-2xl sm:text-3xl font-bold">
                      {t.title.substring(0, 2).toUpperCase()}
                    </span>
                  )}

                  {/* Desktop hover overlay */}
                  <div className="hidden md:flex absolute inset-0 bg-black/75 opacity-0 group-hover:opacity-100 flex-col items-center justify-center gap-1.5 transition-opacity">
                    {canPlay && (
                      <span className="text-white font-mono text-xs border border-white px-2.5 py-1">
                        {isCurrent && isPlaying ? 'PAUSE' : 'PLAY'}
                      </span>
                    )}
                    {canPlay && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          addToQueue(t);
                        }}
                        className="text-zinc-200 hover:bg-accent hover:border-accent hover:text-white font-mono text-[10px] border border-zinc-500 px-2 py-0.5 tracking-widest transition-colors"
                      >
                        + QUEUE
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPlaylistModalTrack(t);
                      }}
                      className="text-zinc-200 hover:bg-accent hover:border-accent hover:text-white font-mono text-[10px] border border-zinc-500 px-2 py-0.5 tracking-widest transition-colors"
                    >
                      + PLAYLIST
                    </button>
                  </div>

                  {isCurrent && isPlaying && (
                    <div className="absolute top-0 right-0 bg-accent text-white text-[10px] font-mono px-1.5 py-0.5">
                      ▶
                    </div>
                  )}
                </div>

                <div className="mt-2 flex flex-col min-w-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/tracks/${t.id}`);
                    }}
                    className={`font-bold text-xs leading-tight truncate text-left hover:text-accent transition-colors py-0.5 ${
                      isCurrent ? 'text-accent' : 'text-zinc-100'
                    }`}
                    title={t.title}
                  >
                    {t.title}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/artists/${encodeURIComponent(t.owner_webid)}`);
                    }}
                    className="text-[11px] text-zinc-400 truncate text-left hover:text-accent transition-colors py-0.5"
                  >
                    {t.artist_name}
                  </button>
                  <div className="flex justify-between items-center gap-1 mt-1 font-mono text-[9px] text-zinc-600 min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <LikeButton
                        trackId={t.id}
                        likeCount={t.like_count}
                        isLiked={t.is_liked}
                        onUpdate={(c, l) => handleLikeUpdate(t.id, c, l)}
                      />
                      <span className="shrink-0">·</span>
                      <span className="truncate">
                        {(t.genre?.[0] || 'UNKNOWN').toUpperCase()}
                      </span>
                    </div>
                    <span className="shrink-0">
                      {t.duration_seconds
                        ? `${Math.floor(t.duration_seconds / 60)}:${String(t.duration_seconds % 60).padStart(2, '0')}`
                        : '--:--'}
                    </span>
                  </div>

                  {/* Mobile touch actions (no hover on mobile) */}
                  <div className="flex md:hidden items-center gap-1 mt-2">
                    {canPlay && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          addToQueue(t);
                        }}
                        className="flex-1 min-h-[36px] border border-zinc-800 text-zinc-400 active:border-accent active:text-accent font-mono text-[9px] tracking-widest transition-colors"
                      >
                        + QUEUE
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPlaylistModalTrack(t);
                      }}
                      className="flex-1 min-h-[36px] border border-zinc-800 text-zinc-400 active:border-accent active:text-accent font-mono text-[9px] tracking-widest transition-colors"
                    >
                      + LIST
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {playlistModalTrack && (
        <AddToPlaylistModal
          track={playlistModalTrack}
          onClose={() => setPlaylistModalTrack(null)}
        />
      )}
    </div>
  );
}
