import axios from 'axios';

export const API_URL = import.meta.env.DEV
  ? import.meta.env.VITE_API_URL || 'http://localhost:8080'
  : '';

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

export interface User {
  id: string;
  webid: string;
  display_name: string;
  bio?: string | null;
  avatar_url?: string | null;
  is_admin: boolean;
}

export interface Track {
  id: string;
  title: string;
  artist_name: string;
  owner_webid: string;
  cover_url: string | null;
  duration_seconds: number | null;
  genre: string[] | null;
  stream_access: 'free' | 'login_required' | 'paid';
  stream_allowed: boolean;
  audio_url: string | null;
  created_at: string;
  like_count: number;
  is_liked: boolean;
  // Detail & Dashboard fields (may be undefined in public list endpoints)
  description?: string | null;
  lyrics?: string | null;
  composer?: string | null;
  lyricist?: string | null;
  producer?: string | null;
  released_at?: string | null;
  isrc_code?: string | null;
  download_enabled?: boolean;
  download_price_cents?: number;
  download_currency?: string;
  tip_enabled?: boolean;
  visibility?: 'public' | 'private' | 'unlisted';
  status?: string;
}

export interface Comment {
  id: string;
  user_webid: string;
  display_name: string;
  content: string;
  created_at: string;
  is_owner: boolean;
}

export type SearchSuggestion =
  | { type: 'track'; id: string; label: string }
  | { type: 'artist'; webid: string; label: string };

export interface Playlist {
  id: string;
  owner_id: string;
  owner_webid: string;
  owner_name?: string | null;
  name: string;
  description: string | null;
  visibility: 'private' | 'public' | 'unlisted';
  track_count: number;
  created_at: string;
  updated_at: string;
}

export interface PlaylistDetail extends Playlist {
  is_owner: boolean;
  tracks: Track[];
}
