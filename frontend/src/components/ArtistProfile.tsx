import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, Track } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { usePlayer } from '../contexts/PlayerContext';

interface Props {
  webid: string;
  onBack: () => void;
}

interface Profile {
  webid: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
  track_count: number;
  follower_count: number;
  is_following: boolean;
  is_self: boolean;
}

export function ArtistProfile({ webid, onBack }: Props) {
  const { user } = useAuth();
  const { playTrack, currentTrack, isPlaying } = usePlayer();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [followLoading, setFollowLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const encoded = encodeURIComponent(webid);
      const [profileRes, tracksRes] = await Promise.all([
        api.get(`/api/artists/${encoded}`),
        api.get(`/api/artists/${encoded}/tracks`),
      ]);
      setProfile(profileRes.data.data);
      setTracks(tracksRes.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [webid]);

  async function toggleFollow() {
    if (!profile || followLoading) return;
    setFollowLoading(true);
    try {
      const encoded = encodeURIComponent(webid);
      if (profile.is_following) {
        await api.delete(`/api/users/${encoded}/follow`);
        setProfile({
          ...profile,
          is_following: false,
          follower_count: Math.max(0, profile.follower_count - 1),
        });
      } else {
        await api.post(`/api/users/${encoded}/follow`);
        setProfile({
          ...profile,
          is_following: true,
          follower_count: profile.follower_count + 1,
        });
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      setFollowLoading(false);
    }
  }

  if (loading) {
    return <div className="text-zinc-500 font-mono text-xs">FETCHING ARTIST...</div>;
  }

  if (!profile) {
    return <div className="text-zinc-500 font-mono text-xs">ARTIST NOT FOUND.</div>;
  }

  return (
    <div className="w-full min-w-0">
      {/* Back button */}
      <button
        type="button"
        onClick={onBack}
        className="min-h-[44px] md:min-h-0 inline-flex items-center text-[11px] md:text-[10px] font-mono text-zinc-500 hover:text-accent mb-4 transition-colors"
      >
        ← BACK TO LIBRARY
      </button>

      {/* Profile header: vertical stack on mobile, side-by-side on sm+ */}
      <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-6 mb-6 pb-6 border-b border-zinc-800">
        <div className="w-24 h-24 sm:w-32 sm:h-32 bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0 overflow-hidden">
          {profile.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={profile.display_name}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-zinc-700 font-mono text-2xl sm:text-3xl font-bold">
              {profile.display_name.substring(0, 2).toUpperCase()}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0 w-full">
          <div className="text-[10px] font-mono text-zinc-500 tracking-widest mb-1">
            ARTIST
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-zinc-100 mb-2 break-words">
            {profile.display_name}
          </h2>
          <div
            className="text-[11px] font-mono text-zinc-500 break-all sm:truncate mb-3 select-text"
            title={profile.webid}
          >
            {profile.webid}
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono text-zinc-400">
            <span>
              <span className="text-zinc-100 font-bold">{profile.track_count}</span> TRACKS
            </span>
            <span>
              <span className="text-zinc-100 font-bold">{profile.follower_count}</span> FOLLOWERS
            </span>
          </div>

          {user && !profile.is_self && (
            <button
              type="button"
              onClick={toggleFollow}
              disabled={followLoading}
              className={`mt-4 min-h-[44px] md:min-h-[36px] text-[11px] md:text-[10px] font-mono px-5 md:px-4 py-2 border transition-colors tracking-widest disabled:opacity-50 ${
                profile.is_following
                  ? 'border-zinc-700 text-zinc-400 hover:border-accent hover:text-accent'
                  : 'border-zinc-50 bg-zinc-50 text-zinc-950 hover:bg-accent hover:border-accent hover:text-white'
              }`}
            >
              {followLoading
                ? 'WORKING...'
                : profile.is_following
                ? 'UNFOLLOW'
                : 'FOLLOW'}
            </button>
          )}

          {profile.is_self && (
            <div className="mt-4 flex flex-wrap items-center gap-3 text-[10px] font-mono tracking-widest">
              <span className="text-zinc-600">[ THIS IS YOU ]</span>
              <Link
                to="/settings"
                className="min-h-[44px] md:min-h-[32px] inline-flex items-center text-zinc-400 hover:text-[#e8a44a] border border-zinc-800 hover:border-[#e8a44a] px-3 py-1 transition-colors"
              >
                EDIT PROFILE
              </Link>
            </div>
          )}

          {/* ABOUT / Bio section */}
          <div className="mt-5 pt-4 border-t border-zinc-800">
            <div className="text-[10px] font-mono text-zinc-500 tracking-widest mb-2">
              ABOUT
            </div>
            {profile.bio && profile.bio.trim() ? (
              <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap break-words max-w-2xl select-text">
                {profile.bio}
              </p>
            ) : (
              <p className="text-xs font-mono text-zinc-600">
                No bio yet.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Tracks */}
      {tracks.length === 0 ? (
        <div className="text-zinc-500 font-mono text-xs">
          NO TRACKS YET.
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5 md:gap-3">
          {tracks.map((t) => {
            const isCurrent = currentTrack?.id === t.id;
            const canPlay = t.stream_allowed && t.audio_url;

            return (
              <div
                key={t.id}
                onClick={() => canPlay && playTrack(t)}
                className={`
                  group flex flex-col border p-1.5 md:p-1 min-w-0 transition-colors
                  ${canPlay ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}
                  ${isCurrent
                    ? 'bg-zinc-900/50 border-zinc-700'
                    : 'border-zinc-900 md:border-transparent hover:border-zinc-700'}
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

                  {canPlay && (
                    <div className="hidden md:flex absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 items-center justify-center transition-opacity">
                      <span className="text-white font-mono text-xs border border-white px-2 py-1">
                        {isCurrent && isPlaying ? 'PAUSE' : 'PLAY'}
                      </span>
                    </div>
                  )}

                  {isCurrent && isPlaying && (
                    <div className="absolute top-0 right-0 bg-accent text-white text-[10px] font-mono px-1.5 py-0.5">
                      ▶
                    </div>
                  )}
                </div>

                <div className="mt-2 flex flex-col min-w-0">
                  <Link
                    to={`/tracks/${t.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className={`font-bold text-xs leading-tight truncate hover:text-accent transition-colors ${
                      isCurrent ? 'text-accent' : 'text-zinc-100'
                    }`}
                    title={t.title}
                  >
                    {t.title}
                  </Link>
                  <div className="flex justify-between items-center gap-1 mt-1 font-mono text-[9px] text-zinc-600 min-w-0">
                    <span className="truncate">
                      {(t.genre?.[0] || 'UNKNOWN').toUpperCase()}
                    </span>
                    <span className="shrink-0">
                      {t.duration_seconds
                        ? `${Math.floor(t.duration_seconds / 60)}:${String(
                            t.duration_seconds % 60,
                          ).padStart(2, '0')}`
                        : '--:--'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
