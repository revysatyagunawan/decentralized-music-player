import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { api, Track } from '../api';
import { useToast } from './ToastContext';

const RECENT_PLAY_WINDOW_MS = 30 * 60 * 1000;

interface PlayTrackOptions {
  addToQueue?: boolean;
}

interface PlayerContextValue {
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  queue: Track[];
  queueIndex: number;
  autoplay: boolean;
  playTrack: (track: Track, options?: PlayTrackOptions) => void;
  playQueue: (tracks: Track[], startIndex?: number) => void;
  playNext: () => Promise<void>;
  playPrev: () => void;
  addToQueue: (track: Track) => void;
  toggleAutoplay: () => void;
  toggle: () => void;
  seek: (time: number) => void;
  setVolume: (vol: number) => void;
  close: () => void;
  toggleLike: () => Promise<void>;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const { showToast } = useToast();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentTrackRef = useRef<Track | null>(null);
  const queueRef = useRef<Track[]>([]);
  const queueIndexRef = useRef<number>(-1);
  const autoplayRef = useRef<boolean>(true);
  const autoplayFetchingRef = useRef<boolean>(false);
  const lastErroredTrackIdRef = useRef<string | null>(null);
  const playedHistoryRef = useRef<Map<string, number>>(new Map());
  const playNextRef = useRef<() => Promise<void>>(async () => {});

  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(1);
  const [queue, setQueue] = useState<Track[]>([]);
  const [queueIndex, setQueueIndex] = useState(-1);
  const [autoplay, setAutoplay] = useState(true);

  const loadAndPlayTrack = useCallback((track: Track) => {
    const audio = audioRef.current;
    if (!audio || !track.audio_url) return;

    lastErroredTrackIdRef.current = null;
    currentTrackRef.current = track;
    playedHistoryRef.current.set(track.id, Date.now());

    audio.src = track.audio_url;
    audio.load();
    audio
      .play()
      .then(() => {
        api
          .post(`/api/tracks/${track.id}/play`)
          .then(() => window.dispatchEvent(new Event('history:refresh')))
          .catch(() => {});
      })
      .catch((err) => console.error('Play failed:', err));

    setCurrentTrack(track);
    setCurrentTime(0);
  }, []);

  const isRecentlyPlayed = useCallback((trackId: string) => {
    const ts = playedHistoryRef.current.get(trackId);
    if (!ts) return false;
    return Date.now() - ts < RECENT_PLAY_WINDOW_MS;
  }, []);

  const triggerAutoplay = useCallback(async () => {
    if (autoplayFetchingRef.current) return;
    autoplayFetchingRef.current = true;

    try {
      const current = currentTrackRef.current;
      let candidates: Track[] = [];

      // 1. Try related tracks (same genre) first
      if (current) {
        try {
          const relatedRes = await api.get(`/api/tracks/${current.id}/related?limit=5`);
          const related: Track[] = relatedRes.data.data || [];
          candidates = related.filter(
            (t) =>
              t.stream_allowed &&
              t.audio_url &&
              t.id !== current.id &&
              !isRecentlyPlayed(t.id),
          );
        } catch (err) {
          console.error('Failed to fetch related tracks:', err);
        }
      }

      // 2. Fallback to general catalog tracks filtered by 30-min history
      if (candidates.length === 0) {
        const res = await api.get('/api/tracks?limit=10');
        const all: Track[] = res.data.data || [];
        candidates = all.filter(
          (t) =>
            t.stream_allowed &&
            t.audio_url &&
            t.id !== current?.id &&
            !isRecentlyPlayed(t.id),
        );
      }

      if (candidates.length === 0) {
        setIsPlaying(false);
        return;
      }

      const nextTrack = candidates[Math.floor(Math.random() * candidates.length)];
      const existingIdx = queueRef.current.findIndex((t) => t.id === nextTrack.id);
      if (existingIdx !== -1) {
        queueIndexRef.current = existingIdx;
        setQueueIndex(existingIdx);
      } else {
        const nextQueue = [...queueRef.current, nextTrack];
        const nextIdx = nextQueue.length - 1;
        queueRef.current = nextQueue;
        queueIndexRef.current = nextIdx;
        setQueue(nextQueue);
        setQueueIndex(nextIdx);
      }

      loadAndPlayTrack(nextTrack);
    } catch (err) {
      console.error('Autoplay failed:', err);
      setIsPlaying(false);
    } finally {
      autoplayFetchingRef.current = false;
    }
  }, [isRecentlyPlayed, loadAndPlayTrack]);

  const playNext = useCallback(async () => {
    const nextIdx = queueIndexRef.current + 1;
    if (nextIdx >= 0 && nextIdx < queueRef.current.length) {
      const nextTrack = queueRef.current[nextIdx];
      queueIndexRef.current = nextIdx;
      setQueueIndex(nextIdx);
      loadAndPlayTrack(nextTrack);
      return;
    }

    if (autoplayRef.current) {
      await triggerAutoplay();
    } else {
      setIsPlaying(false);
    }
  }, [loadAndPlayTrack, triggerAutoplay]);

  useEffect(() => {
    playNextRef.current = playNext;
  }, [playNext]);

  const playPrev = useCallback(() => {
    const prevIdx = queueIndexRef.current - 1;
    if (prevIdx >= 0 && prevIdx < queueRef.current.length) {
      const prevTrack = queueRef.current[prevIdx];
      queueIndexRef.current = prevIdx;
      setQueueIndex(prevIdx);
      loadAndPlayTrack(prevTrack);
      return;
    }

    const audio = audioRef.current;
    if (audio && currentTrackRef.current) {
      audio.currentTime = 0;
      setCurrentTime(0);
    }
  }, [loadAndPlayTrack]);

  const addToQueue = useCallback(
    (track: Track) => {
      if (!track.stream_allowed || !track.audio_url) return;
      if (queueRef.current.some((t) => t.id === track.id)) {
        showToast('Already in queue');
        return;
      }
      const nextQueue = [...queueRef.current, track];
      queueRef.current = nextQueue;
      setQueue(nextQueue);
      showToast('Added to queue');
    },
    [showToast],
  );

  const toggleAutoplay = useCallback(() => {
    setAutoplay((prev) => {
      const next = !prev;
      autoplayRef.current = next;
      return next;
    });
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audioRef.current = audio;
    audio.volume = 1;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onLoadedMetadata = () => setDuration(audio.duration || 0);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      setIsPlaying(false);
      playNextRef.current();
    };
    const onError = async () => {
      const track = currentTrackRef.current;
      if (!track || !audio.getAttribute('src')) return;
      if (lastErroredTrackIdRef.current === track.id) return;
      lastErroredTrackIdRef.current = track.id;

      setIsPlaying(false);
      try {
        const res = await api.post(`/api/tracks/${track.id}/verify`);
        if (res.data?.data?.status === 'deleted') {
          window.dispatchEvent(new Event('tracks:refresh'));
        }
      } catch (err) {
        console.error('Track verification failed:', err);
      }
      showToast('Track is no longer available on Pod', 'error');
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [showToast]);

  const playTrack = useCallback(
    (track: Track, options?: PlayTrackOptions) => {
      const audio = audioRef.current;
      if (!audio || !track.audio_url) return;

      if (currentTrackRef.current?.id === track.id) {
        if (audio.paused) audio.play().catch((err) => console.error('Play failed:', err));
        else audio.pause();
        return;
      }

      const shouldAddToQueue = options?.addToQueue ?? true;

      if (shouldAddToQueue) {
        const existingIdx = queueRef.current.findIndex((t) => t.id === track.id);
        if (existingIdx !== -1) {
          const updatedQueue = queueRef.current.map((t, i) =>
            i === existingIdx ? track : t,
          );
          queueRef.current = updatedQueue;
          queueIndexRef.current = existingIdx;
          setQueue(updatedQueue);
          setQueueIndex(existingIdx);
        } else {
          const nextQueue = [...queueRef.current, track];
          const nextIdx = nextQueue.length - 1;
          queueRef.current = nextQueue;
          queueIndexRef.current = nextIdx;
          setQueue(nextQueue);
          setQueueIndex(nextIdx);
        }
      } else {
        queueRef.current = [track];
        queueIndexRef.current = 0;
        setQueue([track]);
        setQueueIndex(0);
      }

      loadAndPlayTrack(track);
    },
    [loadAndPlayTrack],
  );

  const playQueue = useCallback(
    (tracks: Track[], startIndex = 0) => {
      const playable = tracks.filter((t) => t.stream_allowed && t.audio_url);
      if (playable.length === 0) return;

      const idx = Math.max(0, Math.min(startIndex, playable.length - 1));
      queueRef.current = playable;
      queueIndexRef.current = idx;
      setQueue(playable);
      setQueueIndex(idx);
      loadAndPlayTrack(playable[idx]);
    },
    [loadAndPlayTrack],
  );

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrackRef.current) return;
    if (audio.paused) audio.play().catch((err) => console.error('Play failed:', err));
    else audio.pause();
  }, []);

  const seek = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = time;
    setCurrentTime(time);
  }, []);

  const setVolume = useCallback((vol: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = vol;
    setVolumeState(vol);
  }, []);

  const close = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    currentTrackRef.current = null;
    queueRef.current = [];
    queueIndexRef.current = -1;
    lastErroredTrackIdRef.current = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    setCurrentTrack(null);
    setQueue([]);
    setQueueIndex(-1);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, []);

  const toggleLike = useCallback(async () => {
    const track = currentTrackRef.current;
    if (!track) return;
    try {
      let updated: Track;
      if (track.is_liked) {
        await api.delete(`/api/tracks/${track.id}/likes`);
        updated = {
          ...track,
          is_liked: false,
          like_count: Math.max(0, (track.like_count || 0) - 1),
        };
      } else {
        await api.post(`/api/tracks/${track.id}/likes`);
        updated = {
          ...track,
          is_liked: true,
          like_count: (track.like_count || 0) + 1,
        };
      }
      currentTrackRef.current = updated;
      setCurrentTrack(updated);
      const updatedQueue = queueRef.current.map((t) => (t.id === updated.id ? updated : t));
      queueRef.current = updatedQueue;
      setQueue(updatedQueue);
      window.dispatchEvent(new Event('tracks:refresh'));
    } catch (err) {
      console.error('Like failed:', err);
    }
  }, []);

  return (
    <PlayerContext.Provider
      value={{
        currentTrack,
        isPlaying,
        currentTime,
        duration,
        volume,
        queue,
        queueIndex,
        autoplay,
        playTrack,
        playQueue,
        playNext,
        playPrev,
        addToQueue,
        toggleAutoplay,
        toggle,
        seek,
        setVolume,
        close,
        toggleLike,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within PlayerProvider');
  return ctx;
}
