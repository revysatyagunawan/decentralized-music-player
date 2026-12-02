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

interface PlayerContextValue {
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  playTrack: (track: Track) => void;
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
  const lastErroredTrackIdRef = useRef<string | null>(null);

  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(1);

  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);

  useEffect(() => {
    const audio = new Audio();
    audioRef.current = audio;
    audio.volume = 1;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onLoadedMetadata = () => setDuration(audio.duration || 0);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => setIsPlaying(false);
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
    (track: Track) => {
      const audio = audioRef.current;
      if (!audio || !track.audio_url) return;

      if (currentTrack?.id === track.id) {
        if (audio.paused) audio.play().catch((err) => console.error('Play failed:', err));
        else audio.pause();
        return;
      }

      lastErroredTrackIdRef.current = null;
      currentTrackRef.current = track;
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
    },
    [currentTrack],
  );

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (audio.paused) audio.play().catch((err) => console.error('Play failed:', err));
    else audio.pause();
  }, [currentTrack]);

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
    lastErroredTrackIdRef.current = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    setCurrentTrack(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, []);

  const toggleLike = useCallback(async () => {
    if (!currentTrack) return;
    try {
      if (currentTrack.is_liked) {
        await api.delete(`/api/tracks/${currentTrack.id}/likes`);
        setCurrentTrack({
          ...currentTrack,
          is_liked: false,
          like_count: Math.max(0, (currentTrack.like_count || 0) - 1),
        });
      } else {
        await api.post(`/api/tracks/${currentTrack.id}/likes`);
        setCurrentTrack({
          ...currentTrack,
          is_liked: true,
          like_count: (currentTrack.like_count || 0) + 1,
        });
      }
      window.dispatchEvent(new Event('tracks:refresh'));
    } catch (err) {
      console.error('Like failed:', err);
    }
  }, [currentTrack]);

  return (
    <PlayerContext.Provider
      value={{
        currentTrack,
        isPlaying,
        currentTime,
        duration,
        volume,
        playTrack,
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
