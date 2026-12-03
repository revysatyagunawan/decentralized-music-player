import { FormEvent, useEffect, useState } from 'react';
import { api, Playlist, Track } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

interface Props {
  track: Track;
  onClose: () => void;
}

export function AddToPlaylistModal({ track, onClose }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newVisibility, setNewVisibility] = useState<'private' | 'public' | 'unlisted'>('private');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    api
      .get('/api/playlists/mine')
      .then((res) => {
        if (!cancelled) setPlaylists(res.data.data || []);
      })
      .catch((err) => console.error(err))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  async function handleAdd(playlist: Playlist) {
    if (busyId) return;
    setBusyId(playlist.id);
    try {
      await api.post(`/api/playlists/${playlist.id}/tracks`, { track_id: track.id });
      showToast(`Added to "${playlist.name}"`);
      setPlaylists((prev) =>
        prev.map((p) =>
          p.id === playlist.id ? { ...p, track_count: (p.track_count || 0) + 1 } : p,
        ),
      );
      window.dispatchEvent(new Event('playlists:refresh'));
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to add track';
      showToast(msg, 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateAndAdd(e: FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed || creating) return;

    setCreating(true);
    try {
      const createRes = await api.post('/api/playlists', {
        name: trimmed,
        visibility: newVisibility,
      });
      const created: Playlist = createRes.data.data;

      await api.post(`/api/playlists/${created.id}/tracks`, { track_id: track.id });
      showToast(`Created "${created.name}" & added track`);
      setPlaylists((prev) => [{ ...created, track_count: 1 }, ...prev]);
      setNewName('');
      window.dispatchEvent(new Event('playlists:refresh'));
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to create playlist';
      showToast(msg, 'error');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div
      className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-zinc-950 border border-zinc-700 w-full max-w-md max-h-[85dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-2 border-b border-zinc-800 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="text-[10px] font-mono text-zinc-500 tracking-widest">
              ADD TO PLAYLIST
            </div>
            <div className="text-xs font-bold text-zinc-100 truncate mt-0.5">
              {track.title}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-500 hover:text-accent font-mono text-xs shrink-0"
          >
            X
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex flex-col gap-4">
          {!user ? (
            <div className="text-xs font-mono text-zinc-500 py-4 text-center">
              LOGIN REQUIRED TO MANAGE PLAYLISTS.
            </div>
          ) : (
            <>
              {/* Existing playlists */}
              <div>
                <div className="text-[10px] font-mono text-zinc-500 tracking-widest mb-2">
                  YOUR PLAYLISTS
                </div>
                {loading ? (
                  <div className="text-[10px] font-mono text-zinc-600">LOADING...</div>
                ) : playlists.length === 0 ? (
                  <div className="border border-zinc-800 p-3 text-[10px] font-mono text-zinc-600 text-center">
                    NO PLAYLISTS YET. CREATE ONE BELOW.
                  </div>
                ) : (
                  <div className="border border-zinc-800 max-h-48 overflow-y-auto">
                    {playlists.map((p, i) => (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between gap-3 px-3 py-2 ${
                          i < playlists.length - 1 ? 'border-b border-zinc-800' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-zinc-100 truncate">
                            {p.name}
                          </div>
                          <div className="text-[9px] font-mono text-zinc-500">
                            {p.visibility.toUpperCase()} · {p.track_count || 0} TRACKS
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAdd(p)}
                          disabled={busyId === p.id}
                          className="shrink-0 min-h-[44px] sm:min-h-[32px] text-[10px] font-mono border border-zinc-800 text-zinc-300 hover:border-accent hover:bg-accent hover:text-white disabled:opacity-30 px-3 sm:px-2.5 py-1 tracking-widest transition-colors"
                        >
                          {busyId === p.id ? '...' : '+ ADD'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Create new playlist */}
              <form
                onSubmit={handleCreateAndAdd}
                className="border-t border-zinc-800 pt-4 flex flex-col gap-2.5"
              >
                <div className="text-[10px] font-mono text-zinc-500 tracking-widest">
                  NEW PLAYLIST
                </div>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Playlist name (e.g. Late Night)"
                  required
                  className="w-full min-h-[44px] sm:min-h-[36px] bg-transparent border border-zinc-800 text-sm sm:text-xs px-2.5 py-1.5 outline-none focus:border-zinc-400 text-zinc-100 placeholder:text-zinc-700"
                />
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={newVisibility}
                    onChange={(e) =>
                      setNewVisibility(e.target.value as 'private' | 'public' | 'unlisted')
                    }
                    className="min-h-[44px] sm:min-h-[36px] bg-zinc-950 border border-zinc-800 text-xs sm:text-[10px] font-mono px-2.5 py-1.5 outline-none focus:border-zinc-400 text-zinc-300"
                  >
                    <option value="private">PRIVATE</option>
                    <option value="public">PUBLIC</option>
                    <option value="unlisted">UNLISTED</option>
                  </select>
                  <button
                    type="submit"
                    disabled={creating || !newName.trim()}
                    className="flex-1 min-h-[44px] sm:min-h-[36px] bg-zinc-50 text-zinc-950 hover:bg-accent hover:text-white disabled:opacity-30 disabled:cursor-not-allowed text-[10px] font-bold font-mono py-2 tracking-widest transition-colors"
                  >
                    {creating ? 'CREATING...' : 'CREATE & ADD'}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
