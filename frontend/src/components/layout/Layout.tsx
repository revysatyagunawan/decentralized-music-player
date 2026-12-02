import { useEffect, useRef, useState, FormEvent } from 'react';
import { Link, Outlet, useNavigate, useSearchParams, useLocation, NavLink } from 'react-router-dom';
import { LoginButton } from '../LoginButton';
import { GlobalPlayer } from '../player/GlobalPlayer';
import { usePlayer } from '../../contexts/PlayerContext';
import { useAuth } from '../../contexts/AuthContext';
import { api, SearchSuggestion, Track } from '../../api';

const MENU_ITEMS = [
  { to: '/', label: 'LIBRARY', end: true },
  { to: '/feed', label: 'FEED', end: false },
  { to: '/playlists', label: 'PLAYLISTS', end: false },
  { to: '/dashboard', label: 'DASHBOARD', end: false },
];

export function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [inputValue, setInputValue] = useState(searchParams.get('q') || '');
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [recentPlays, setRecentPlays] = useState<Track[]>([]);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const { user } = useAuth();
  const { currentTrack, isPlaying, playTrack } = usePlayer();

  useEffect(() => {
    if (!user) {
      setRecentPlays([]);
      return;
    }

    let cancelled = false;
    async function loadHistory() {
      try {
        const res = await api.get('/api/users/me/history?limit=5');
        if (!cancelled) setRecentPlays(res.data.data || []);
      } catch (err) {
        console.error('Failed to load recent plays:', err);
      }
    }

    loadHistory();

    const handler = () => loadHistory();
    window.addEventListener('history:refresh', handler);
    window.addEventListener('tracks:refresh', handler);
    return () => {
      cancelled = true;
      window.removeEventListener('history:refresh', handler);
      window.removeEventListener('tracks:refresh', handler);
    };
  }, [user]);

  // Debounced search autocomplete (300ms)
  useEffect(() => {
    const trimmed = inputValue.trim();
    if (!trimmed) {
      setSuggestions([]);
      setShowDropdown(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.get(`/api/search/suggest?q=${encodeURIComponent(trimmed)}`);
        if (!cancelled) {
          const items: SearchSuggestion[] = res.data.data || [];
          setSuggestions(items);
          setShowDropdown(items.length > 0);
        }
      } catch {
        if (!cancelled) {
          setSuggestions([]);
          setShowDropdown(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [inputValue]);

  // Close suggestion dropdown on outside click
  useEffect(() => {
    function handleMouseDown(e: MouseEvent) {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, []);

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    setShowDropdown(false);
    const trimmed = inputValue.trim();
    if (trimmed) navigate(`/?q=${encodeURIComponent(trimmed)}`);
    else navigate('/');
  }

  function clearSearch() {
    setInputValue('');
    setSuggestions([]);
    setShowDropdown(false);
    navigate('/');
  }

  function handleSelectSuggestion(item: SearchSuggestion) {
    setShowDropdown(false);
    if (item.type === 'track') {
      navigate(`/tracks/${item.id}`);
    } else {
      navigate(`/artists/${encodeURIComponent(item.webid)}`);
    }
  }

  const showSearch = location.pathname === '/';
  const activeQuery = searchParams.get('q') || '';
  const showClear = showSearch && (activeQuery || inputValue);

  return (
    <div className="h-screen flex flex-col bg-zinc-950 text-zinc-50 font-sans select-none">
      {/* Header with navbar */}
      <header className="h-14 flex items-center justify-between px-4 border-b border-zinc-800 shrink-0 gap-6">
        <div className="flex items-center gap-8">
          <Link
            to="/"
            className="font-bold tracking-widest text-lg hover:text-accent transition-colors shrink-0"
          >
            SOLID<span className="text-accent">.</span>MUSIC
          </Link>

          <nav className="flex items-center gap-2">
            {MENU_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `text-[10px] font-mono font-bold tracking-widest px-3 py-1.5 border transition-colors ${
                    isActive
                      ? 'bg-accent text-white border-accent'
                      : 'bg-zinc-50 text-zinc-950 border-zinc-50 hover:bg-accent hover:text-white hover:border-accent'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {showSearch && (
            <div ref={searchContainerRef} className="relative">
              <form onSubmit={handleSearch} className="flex items-center gap-2">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onFocus={() => suggestions.length > 0 && setShowDropdown(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setShowDropdown(false);
                    }
                  }}
                  placeholder="SEARCH..."
                  className="bg-transparent border border-zinc-800 text-xs font-mono px-3 py-1.5 w-52 outline-none focus:border-zinc-400 text-zinc-200 placeholder:text-zinc-700"
                />
                <button
                  type="submit"
                  className="text-[10px] font-mono bg-zinc-50 text-zinc-950 hover:bg-accent hover:text-white px-3 py-1.5 transition-colors font-bold tracking-widest"
                >
                  FIND
                </button>
                {showClear && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    className="text-[10px] font-mono text-zinc-500 hover:text-accent px-2 py-1 transition-colors"
                  >
                    X
                  </button>
                )}
              </form>

              {showDropdown && suggestions.length > 0 && (
                <div className="absolute top-full left-0 w-72 mt-1 bg-zinc-950 border border-zinc-700 z-50">
                  {suggestions.map((item, idx) => (
                    <button
                      key={item.type === 'track' ? `t-${item.id}` : `a-${item.webid}-${idx}`}
                      type="button"
                      onClick={() => handleSelectSuggestion(item)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-zinc-900 transition-colors ${
                        idx < suggestions.length - 1 ? 'border-b border-zinc-800' : ''
                      }`}
                    >
                      <span className="text-xs text-zinc-100 truncate font-sans">
                        {item.label}
                      </span>
                      <span
                        className={`text-[9px] font-mono tracking-widest shrink-0 ${
                          item.type === 'track' ? 'text-accent' : 'text-zinc-500'
                        }`}
                      >
                        [{item.type.toUpperCase()}]
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              `text-[10px] font-mono font-bold tracking-widest px-3 py-1.5 border transition-colors ${
                isActive
                  ? 'bg-[#e8a44a] text-zinc-950 border-[#e8a44a]'
                  : 'border-zinc-800 text-zinc-300 hover:border-[#e8a44a] hover:text-[#e8a44a]'
              }`
            }
          >
            SETTINGS
          </NavLink>
          <LoginButton />
        </div>
      </header>

      {/* Main: 2 columns (sidebar + content) */}
      <main className="flex-1 flex overflow-hidden pb-20">
        <aside className="w-[280px] border-r border-zinc-800 flex flex-col shrink-0 overflow-hidden">
          <div className="p-4 border-b border-zinc-800 shrink-0">
            <div className="text-[10px] font-mono text-zinc-500 mb-2 tracking-widest">
              NOW PLAYING
            </div>
            <div className="w-full aspect-square bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-700 font-mono text-xs overflow-hidden">
              {currentTrack ? (
                currentTrack.cover_url ? (
                  <img
                    src={currentTrack.cover_url}
                    alt={currentTrack.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-zinc-700 font-mono text-4xl font-bold">
                    {currentTrack.title.substring(0, 2).toUpperCase()}
                  </span>
                )
              ) : (
                '[ NO COVER ]'
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto flex flex-col">
            <div className="p-4 font-mono text-[11px] text-zinc-500 whitespace-pre-wrap leading-relaxed">
{`// MANIFESTO

If you own your music,
you don't need capitalists
to let your friends hear it.

// PRINCIPLES

· Your Pod, your rules
· No central authority
· No paywall for listening
· Files you can take anywhere`}
            </div>

            {/* Recently Played */}
            <div className="border-t border-zinc-800 p-4">
              <div className="text-[10px] font-mono text-zinc-500 tracking-widest mb-3">
                RECENTLY PLAYED
              </div>

              {!user ? (
                <div className="text-[10px] font-mono text-zinc-700">
                  [ LOGIN TO TRACK HISTORY ]
                </div>
              ) : recentPlays.length === 0 ? (
                <div className="text-[10px] font-mono text-zinc-700">
                  [ NO PLAYS YET ]
                </div>
              ) : (
                <div className="flex flex-col border border-zinc-800">
                  {recentPlays.slice(0, 5).map((t, i) => {
                    const isCurrent = currentTrack?.id === t.id;
                    const canPlay = Boolean(t.stream_allowed && t.audio_url);

                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => canPlay && playTrack(t)}
                        disabled={!canPlay}
                        className={`flex items-center gap-2.5 p-2 text-left transition-colors ${
                          i < Math.min(recentPlays.length, 5) - 1
                            ? 'border-b border-zinc-800'
                            : ''
                        } ${
                          canPlay
                            ? 'hover:bg-zinc-900 cursor-pointer'
                            : 'opacity-50 cursor-not-allowed'
                        } ${isCurrent ? 'bg-zinc-900/70' : ''}`}
                      >
                        <div className="w-8 h-8 bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0 overflow-hidden">
                          {t.cover_url ? (
                            <img
                              src={t.cover_url}
                              alt={t.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-zinc-700 font-mono text-[9px] font-bold">
                              {t.title.substring(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div
                            className={`text-[11px] font-bold truncate leading-tight ${
                              isCurrent ? 'text-accent' : 'text-zinc-200'
                            }`}
                          >
                            {isCurrent && isPlaying ? '▶ ' : ''}
                            {t.title}
                          </div>
                          <div className="text-[9px] font-mono text-zinc-500 truncate mt-0.5">
                            {t.artist_name}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </aside>

        <section className="flex-1 flex flex-col min-w-0">
          <Outlet />
        </section>
      </main>

      <GlobalPlayer />
    </div>
  );
}
