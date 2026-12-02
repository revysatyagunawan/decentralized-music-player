import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, Playlist } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

export function PlaylistsPage() {
  const { user, isLoading } = useAuth();
  const { showToast } = useToast();
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<'private' | 'public' | 'unlisted'>('private');
  const [creating, setCreating] = useState(false);

  async function loadPlaylists() {
    if (!user) return;
    setLoading(true);
    try {
      const res = await api.get('/api/playlists/mine');
      setPlaylists(res.data.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPlaylists();
  }, [user]);

  useEffect(() => {
    const handler = () => loadPlaylists();
    window.addEventListener('playlists:refresh', handler);
    return () => window.removeEventListener('playlists:refresh', handler);
  }, [user]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || creating) return;

    setCreating(true);
    try {
      await api.post('/api/playlists', {
        name: trimmed,
        description: description.trim() || null,
        visibility,
      });
      setName('');
      setDescription('');
      setVisibility('private');
      setShowCreate(false);
      showToast('Playlist created');
      await loadPlaylists();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to create playlist', 'error');
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(playlist: Playlist) {
    if (!confirm(`Delete playlist "${playlist.name}"?`)) return;
    try {
      await api.delete(`/api/playlists/${playlist.id}`);
      showToast('Playlist deleted');
      setPlaylists((prev) => prev.filter((p) => p.id !== playlist.id));
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to delete playlist', 'error');
    }
  }

  if (isLoading) {
    return <div className="p-4 text-zinc-500 font-mono text-xs">LOADING...</div>;
  }

  if (!user) {
    return (
      <div className="flex flex-col h-full">
        <div className="min-h-[36px] md:h-8 border-b border-zinc-800 flex items-center px-3 md:px-4 text-[10px] font-mono text-zinc-500 tracking-widest shrink-0">
          PLAYLISTS
        </div>
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="text-zinc-500 font-mono text-xs text-center leading-relaxed">
            LOGIN REQUIRED.
            <br />
            <span className="text-zinc-700">Connect your Pod to create and manage playlists.</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-w-0">
      <div className="min-h-[48px] md:h-10 border-b border-zinc-800 flex items-center justify-between gap-2 px-3 md:px-4 text-[10px] font-mono text-zinc-500 tracking-widest shrink-0">
        <span className="truncate">MY PLAYLISTS ({playlists.length})</span>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className={`min-h-[40px] md:min-h-[28px] px-3 md:px-2.5 py-1 border transition-colors shrink-0 ${
            showCreate
              ? 'border-accent text-accent'
              : 'border-zinc-800 text-zinc-300 hover:border-accent hover:text-accent'
          }`}
        >
          {showCreate ? 'CLOSE' : '+ NEW PLAYLIST'}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 md:p-4">
        {showCreate && (
          <form
            onSubmit={handleCreate}
            className="max-w-lg mb-6 border border-zinc-800 p-4 bg-zinc-900/30 flex flex-col gap-3"
          >
            <div className="text-[10px] font-mono text-zinc-400 tracking-widest">
              CREATE PLAYLIST
            </div>
            <div>
              <label className="text-[9px] font-mono text-zinc-500 block mb-1 tracking-widest">
                NAME
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Late Night"
                required
                className="w-full min-h-[44px] md:min-h-[36px] bg-transparent border border-zinc-800 text-sm md:text-xs px-3 py-2 outline-none focus:border-zinc-400 text-zinc-100 placeholder:text-zinc-700"
              />
            </div>
            <div>
              <label className="text-[9px] font-mono text-zinc-500 block mb-1 tracking-widest">
                DESCRIPTION (OPTIONAL)
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                className="w-full bg-transparent border border-zinc-800 text-sm md:text-xs px-3 py-2 outline-none focus:border-zinc-400 text-zinc-100 resize-none"
              />
            </div>
            <div>
              <label className="text-[9px] font-mono text-zinc-500 block mb-1 tracking-widest">
                VISIBILITY
              </label>
              <select
                value={visibility}
                onChange={(e) =>
                  setVisibility(e.target.value as 'private' | 'public' | 'unlisted')
                }
                className="w-full min-h-[44px] md:min-h-[36px] bg-zinc-950 border border-zinc-800 text-xs font-mono px-3 py-2 outline-none focus:border-zinc-400 text-zinc-200"
              >
                <option value="private">PRIVATE (only you)</option>
                <option value="public">PUBLIC (anyone)</option>
                <option value="unlisted">UNLISTED (anyone with link)</option>
              </select>
            </div>
            <div className="flex gap-2 mt-1">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="flex-1 min-h-[44px] md:min-h-[36px] text-[10px] font-mono border border-zinc-800 text-zinc-400 hover:border-zinc-600 py-2 tracking-widest transition-colors"
              >
                CANCEL
              </button>
              <button
                type="submit"
                disabled={creating || !name.trim()}
                className="flex-1 min-h-[44px] md:min-h-[36px] text-[10px] font-mono bg-zinc-50 text-zinc-950 hover:bg-accent hover:text-white disabled:opacity-30 py-2 font-bold tracking-widest transition-colors"
              >
                {creating ? 'CREATING...' : 'CREATE'}
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="text-zinc-500 font-mono text-xs">FETCHING...</div>
        ) : playlists.length === 0 ? (
          <div className="border border-zinc-800 p-6 md:p-8 text-center font-mono text-xs text-zinc-500 leading-relaxed max-w-xl">
            NO PLAYLISTS YET.
            <br />
            <span className="text-zinc-700 text-[11px]">
              Click &quot;+ NEW PLAYLIST&quot; above or &quot;+ PLAYLIST&quot; on any track.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {playlists.map((p) => (
              <div
                key={p.id}
                className="border border-zinc-800 hover:border-zinc-600 bg-zinc-900/20 flex flex-col justify-between p-4 min-w-0 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-2 font-mono text-[9px] text-zinc-500 tracking-widest">
                    <span className="border border-zinc-800 px-1.5 py-0.5">
                      {p.visibility.toUpperCase()}
                    </span>
                    <span>{p.track_count} TRACKS</span>
                  </div>

                  <Link
                    to={`/playlists/${p.id}`}
                    className="block text-base font-bold text-zinc-100 hover:text-accent truncate transition-colors"
                    title={p.name}
                  >
                    {p.name}
                  </Link>

                  {p.description && (
                    <p className="text-xs text-zinc-400 mt-1.5 line-clamp-2 leading-relaxed break-words">
                      {p.description}
                    </p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-zinc-800 flex items-center justify-between gap-2">
                  <Link
                    to={`/playlists/${p.id}`}
                    className="min-h-[44px] md:min-h-[32px] inline-flex items-center text-[11px] md:text-[10px] font-mono text-zinc-300 hover:text-accent tracking-widest transition-colors"
                  >
                    OPEN →
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(p)}
                    className="min-h-[44px] md:min-h-[32px] px-2 text-[11px] md:text-[10px] font-mono text-zinc-600 hover:text-accent tracking-widest transition-colors"
                  >
                    DELETE
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
