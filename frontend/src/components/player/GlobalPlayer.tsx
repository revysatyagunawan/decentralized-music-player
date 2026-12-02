import { usePlayer } from '../../contexts/PlayerContext';
import { useAuth } from '../../contexts/AuthContext';

function formatTime(sec: number): string {
  if (!isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function GlobalPlayer() {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    queue,
    queueIndex,
    autoplay,
    playNext,
    playPrev,
    toggleAutoplay,
    toggle,
    seek,
    setVolume,
    close,
    toggleLike,
  } = usePlayer();
  const { user } = useAuth();

  if (!currentTrack) return null;

  const hasPrev = queueIndex > 0;
  const hasNext = queueIndex + 1 < queue.length || autoplay;

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-zinc-950 border-t border-zinc-800 px-3 py-2 md:h-20 md:px-4 md:py-0 z-40">
      {/* Mobile layout (< md): 2 compact rows with >=44px touch targets */}
      <div className="flex flex-col gap-1.5 md:hidden">
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={playPrev}
              className={`w-11 h-11 border font-mono text-xs flex items-center justify-center transition-colors ${
                hasPrev
                  ? 'border-zinc-800 hover:border-accent hover:text-accent text-zinc-300'
                  : 'border-zinc-800 text-zinc-600 hover:border-zinc-700 hover:text-zinc-400'
              }`}
              title="Previous"
              aria-label="Previous track"
            >
              &lt;&lt;
            </button>
            <button
              type="button"
              onClick={toggle}
              className="w-11 h-11 border border-zinc-700 hover:border-accent hover:text-accent text-zinc-200 font-mono text-sm flex items-center justify-center transition-colors"
              title={isPlaying ? 'Pause' : 'Play'}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? '||' : '>'}
            </button>
            <button
              type="button"
              onClick={() => playNext()}
              disabled={!hasNext}
              className="w-11 h-11 border border-zinc-800 hover:border-accent hover:text-accent disabled:opacity-30 disabled:cursor-not-allowed text-zinc-300 font-mono text-xs flex items-center justify-center transition-colors"
              title="Next"
              aria-label="Next track"
            >
              &gt;&gt;
            </button>
          </div>

          <div className="flex-1 min-w-0 px-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="text-xs font-bold text-zinc-100 truncate">
                {currentTrack.title}
              </div>
              {queue.length > 0 && (
                <span className="text-[9px] font-mono text-zinc-500 shrink-0">
                  {queueIndex + 1}/{queue.length}
                </span>
              )}
            </div>
            <div className="text-[10px] font-mono text-zinc-500 truncate">
              {currentTrack.artist_name}
            </div>
          </div>

          <button
            type="button"
            onClick={toggleLike}
            disabled={!user}
            className={`w-11 h-11 text-lg flex items-center justify-center transition-colors shrink-0 ${
              !user ? 'opacity-30 cursor-not-allowed text-zinc-700' : 'cursor-pointer'
            } ${currentTrack.is_liked ? 'text-accent' : 'text-zinc-500 hover:text-zinc-200'}`}
            aria-label={currentTrack.is_liked ? 'Unlike' : 'Like'}
          >
            {currentTrack.is_liked ? '♥' : '♡'}
          </button>

          <button
            type="button"
            onClick={close}
            className="w-11 h-11 text-zinc-500 hover:text-accent font-mono text-xs flex items-center justify-center transition-colors shrink-0"
            title="Close"
            aria-label="Close player"
          >
            X
          </button>
        </div>

        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[10px] font-mono text-zinc-500 w-9 text-right shrink-0">
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 100}
            value={currentTime}
            onChange={(e) => seek(Number(e.target.value))}
            aria-label="Seek audio position"
            className="flex-1 min-w-0 h-2 appearance-none bg-zinc-800 accent-accent cursor-pointer"
          />
          <span className="text-[10px] font-mono text-zinc-500 w-9 shrink-0">
            {formatTime(duration)}
          </span>
          <button
            type="button"
            onClick={toggleAutoplay}
            className={`min-h-[36px] text-[9px] font-mono tracking-widest px-2 py-1 border transition-colors shrink-0 ${
              autoplay
                ? 'border-accent text-accent'
                : 'border-zinc-800 text-zinc-500 hover:border-zinc-600 hover:text-zinc-300'
            }`}
            title="Toggle Radio Mode Autoplay"
          >
            AUTO:{autoplay ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Tablet & Desktop layout (md+): single row */}
      <div className="hidden md:flex items-center gap-3 lg:gap-4 h-full">
        {/* Transport controls: <<, Play/Pause, >> */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={playPrev}
            className={`w-10 h-11 border font-mono text-xs flex items-center justify-center transition-colors ${
              hasPrev
                ? 'border-zinc-800 hover:border-accent hover:text-accent text-zinc-300'
                : 'border-zinc-800 text-zinc-600 hover:border-zinc-700 hover:text-zinc-400'
            }`}
            title="Previous"
          >
            &lt;&lt;
          </button>

          <button
            type="button"
            onClick={toggle}
            className="w-11 h-11 border border-zinc-700 hover:border-accent hover:text-accent text-zinc-200 font-mono text-sm flex items-center justify-center transition-colors"
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? '||' : '>'}
          </button>

          <button
            type="button"
            onClick={() => playNext()}
            disabled={!hasNext}
            className="w-10 h-11 border border-zinc-800 hover:border-accent hover:text-accent disabled:opacity-30 disabled:cursor-not-allowed text-zinc-300 font-mono text-xs flex items-center justify-center transition-colors"
            title="Next"
          >
            &gt;&gt;
          </button>
        </div>

        {/* Track info + subtle queue position */}
        <div className="w-36 lg:w-48 min-w-0 shrink-0">
          <div className="flex items-center gap-2">
            <div className="text-xs font-bold text-zinc-100 truncate">
              {currentTrack.title}
            </div>
            {queue.length > 0 && (
              <span
                className="text-[9px] font-mono text-zinc-500 shrink-0"
                title="Queue position"
              >
                {queueIndex + 1}/{queue.length}
              </span>
            )}
          </div>
          <div className="text-[10px] font-mono text-zinc-500 truncate">
            {currentTrack.artist_name}
          </div>
        </div>

        <button
          type="button"
          onClick={toggleLike}
          disabled={!user}
          className={`
            text-lg w-10 h-11 flex items-center justify-center transition-colors shrink-0
            ${!user ? 'opacity-30 cursor-not-allowed text-zinc-700' : 'cursor-pointer'}
            ${currentTrack.is_liked ? 'text-accent' : 'text-zinc-600 hover:text-zinc-300'}
          `}
          title={
            !user
              ? 'Login to like'
              : currentTrack.is_liked
              ? 'Unlike'
              : 'Like'
          }
        >
          {currentTrack.is_liked ? '♥' : '♡'}
        </button>

        <div className="flex-1 flex items-center gap-2 min-w-0">
          <span className="text-[10px] font-mono text-zinc-500 w-10 text-right shrink-0">
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 100}
            value={currentTime}
            onChange={(e) => seek(Number(e.target.value))}
            className="flex-1 min-w-0 h-1 appearance-none bg-zinc-800 accent-accent cursor-pointer"
          />
          <span className="text-[10px] font-mono text-zinc-500 w-10 shrink-0">
            {formatTime(duration)}
          </span>
        </div>

        {/* Autoplay toggle */}
        <button
          type="button"
          onClick={toggleAutoplay}
          className={`min-h-[36px] text-[10px] font-mono tracking-widest px-2.5 py-1 border transition-colors shrink-0 ${
            autoplay
              ? 'border-accent text-accent'
              : 'border-zinc-800 text-zinc-500 hover:border-zinc-600 hover:text-zinc-300'
          }`}
          title="Toggle Radio Mode Autoplay"
        >
          AUTOPLAY: {autoplay ? 'ON' : 'OFF'}
        </button>

        <div className="hidden lg:flex items-center gap-2 shrink-0">
          <span className="text-[10px] font-mono text-zinc-500">VOL</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="w-20 h-1 appearance-none bg-zinc-800 accent-accent cursor-pointer"
          />
        </div>

        <button
          type="button"
          onClick={close}
          className="text-zinc-500 hover:text-accent font-mono text-xs w-10 h-11 flex items-center justify-center transition-colors shrink-0"
          title="Close"
        >
          X
        </button>
      </div>
    </div>
  );
}
