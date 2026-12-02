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
    <div className="fixed bottom-0 left-0 right-0 h-20 bg-zinc-950 border-t border-zinc-800 flex items-center gap-4 px-4 z-50">
      {/* Transport controls: <<, Play/Pause, >> */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={playPrev}
          className={`w-9 h-10 border font-mono text-xs flex items-center justify-center transition-colors ${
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
          className="w-10 h-10 border border-zinc-700 hover:border-accent hover:text-accent text-zinc-200 font-mono text-sm flex items-center justify-center transition-colors"
          title={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? '||' : '>'}
        </button>

        <button
          type="button"
          onClick={() => playNext()}
          disabled={!hasNext}
          className="w-9 h-10 border border-zinc-800 hover:border-accent hover:text-accent disabled:opacity-30 disabled:cursor-not-allowed text-zinc-300 font-mono text-xs flex items-center justify-center transition-colors"
          title="Next"
        >
          &gt;&gt;
        </button>
      </div>

      {/* Track info + subtle queue position */}
      <div className="w-48 min-w-0 shrink-0">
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
          text-lg w-8 h-10 flex items-center justify-center transition-colors shrink-0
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
        <span className="text-[10px] font-mono text-zinc-500 w-10 text-right">
          {formatTime(currentTime)}
        </span>
        <input
          type="range"
          min={0}
          max={duration || 100}
          value={currentTime}
          onChange={(e) => seek(Number(e.target.value))}
          className="flex-1 h-1 appearance-none bg-zinc-800 accent-accent cursor-pointer"
        />
        <span className="text-[10px] font-mono text-zinc-500 w-10">
          {formatTime(duration)}
        </span>
      </div>

      {/* Autoplay toggle */}
      <button
        type="button"
        onClick={toggleAutoplay}
        className={`text-[10px] font-mono tracking-widest px-2 py-1 border transition-colors shrink-0 ${
          autoplay
            ? 'border-accent text-accent'
            : 'border-zinc-800 text-zinc-500 hover:border-zinc-600 hover:text-zinc-300'
        }`}
        title="Toggle Radio Mode Autoplay"
      >
        AUTOPLAY: {autoplay ? 'ON' : 'OFF'}
      </button>

      <div className="flex items-center gap-2 shrink-0">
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
        className="text-zinc-500 hover:text-accent font-mono text-xs w-6 h-10 flex items-center justify-center transition-colors shrink-0"
        title="Close"
      >
        X
      </button>
    </div>
  );
}
