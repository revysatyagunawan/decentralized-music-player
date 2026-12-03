import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../api';
import { uploadTrack, readDuration } from '../lib/pod-writer';

function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function UploadForm() {
  const { user, session } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState('');
  const [description, setDescription] = useState('');
  const [datePublished, setDatePublished] = useState(() => getTodayDateString());
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [lyrics, setLyrics] = useState('');
  const [isrcCode, setIsrcCode] = useState('');
  const [composer, setComposer] = useState('');
  const [lyricist, setLyricist] = useState('');
  const [producer, setProducer] = useState('');
  const [status, setStatus] = useState<{ type: 'info' | 'error' | 'success'; msg: string } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!coverFile) {
      setCoverPreview(null);
      return;
    }
    const url = URL.createObjectURL(coverFile);
    setCoverPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [coverFile]);

  if (!user || !session) {
    return (
      <div className="text-zinc-500 font-mono text-[11px] leading-relaxed">
        LOGIN REQUIRED TO UPLOAD.
        <br />
        <span className="text-zinc-700">
          Your WebID signs the request to your own Pod.
        </span>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return setStatus({ type: 'error', msg: 'NO FILE SELECTED' });
    if (!user || !session) {
      return setStatus({ type: 'error', msg: 'LOGIN REQUIRED TO UPLOAD' });
    }

    setLoading(true);
    setStatus({ type: 'info', msg: 'READING FILE...' });

    try {
      const duration = await readDuration(file);

      setStatus({ type: 'info', msg: 'UPLOADING TO POD + ACL...' });
      const metadataUrl = await uploadTrack(
        file,
        {
          title,
          genre,
          durationSeconds: duration,
          description,
          datePublished,
          lyrics,
          isrcCode,
          composer,
          lyricist,
          producer,
        },
        { webid: user.webid, display_name: user.display_name },
        session.fetch,
        coverFile,
      );

      setStatus({ type: 'info', msg: 'SYNCING TO CATALOG...' });
      await api.post('/api/tracks/sync', { pod_resource_url: metadataUrl });

      setStatus({ type: 'success', msg: 'PUBLISHED. IN CATALOG.' });
      setFile(null);
      setCoverFile(null);
      setTitle('');
      setGenre('');
      setDescription('');
      setDatePublished(getTodayDateString());
      setLyrics('');
      setIsrcCode('');
      setComposer('');
      setLyricist('');
      setProducer('');
      setShowAdvanced(false);
      window.dispatchEvent(new Event('tracks:refresh'));
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'UNKNOWN ERROR';
      setStatus({ type: 'error', msg: msg.toUpperCase() });
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
      <div>
        <label className="text-[10px] font-mono text-zinc-500 block mb-1 tracking-widest">
          TITLE
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          className="w-full min-h-[44px] md:min-h-[36px] bg-transparent border border-zinc-800 text-sm md:text-xs px-2.5 py-2 outline-none focus:border-zinc-400 text-zinc-100"
        />
      </div>

      <div className="text-[10px] font-mono text-zinc-500 truncate">
        ARTIST: {user.display_name}
      </div>

      <div>
        <label className="text-[10px] font-mono text-zinc-500 block mb-1 tracking-widest">
          GENRE
        </label>
        <input
          type="text"
          value={genre}
          onChange={(e) => setGenre(e.target.value)}
          className="w-full min-h-[44px] md:min-h-[36px] bg-transparent border border-zinc-800 text-sm md:text-xs px-2.5 py-2 outline-none focus:border-zinc-400 text-zinc-100"
        />
      </div>

      <div>
        <label className="text-[10px] font-mono text-zinc-500 block mb-1 tracking-widest">
          DESCRIPTION
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          maxLength={5000}
          placeholder="Track liner notes, context, gear..."
          className="w-full bg-transparent border border-zinc-800 text-sm md:text-xs px-2.5 py-2 outline-none focus:border-zinc-400 text-zinc-100 placeholder:text-zinc-700 resize-y"
        />
      </div>

      <div>
        <label className="text-[10px] font-mono text-zinc-500 block mb-1 tracking-widest">
          DATE PUBLISHED
        </label>
        <input
          type="date"
          value={datePublished}
          onChange={(e) => setDatePublished(e.target.value)}
          className="w-full min-h-[44px] md:min-h-[36px] bg-transparent border border-zinc-800 text-xs font-mono px-2.5 py-2 outline-none focus:border-zinc-400 text-zinc-100"
        />
      </div>

      <div>
        <button
          type="button"
          onClick={() => setShowAdvanced((prev) => !prev)}
          className="w-full min-h-[44px] text-left text-[10px] font-mono font-bold tracking-widest border border-zinc-800 px-3 py-2 text-zinc-400 hover:border-[#e8a44a] hover:text-[#e8a44a] transition-colors"
        >
          {showAdvanced ? '[ - ADVANCED METADATA ]' : '[ + ADVANCED METADATA ]'}
        </button>

        {showAdvanced && (
          <div className="border-x border-b border-zinc-800 p-3 flex flex-col gap-3 bg-zinc-950">
            <div>
              <label className="text-[10px] font-mono text-zinc-500 block mb-1 tracking-widest">
                LYRICS
              </label>
              <textarea
                value={lyrics}
                onChange={(e) => setLyrics(e.target.value)}
                rows={4}
                maxLength={20000}
                placeholder="Optional song lyrics..."
                className="w-full bg-transparent border border-zinc-800 text-sm md:text-xs font-mono px-2.5 py-2 outline-none focus:border-zinc-400 text-zinc-100 placeholder:text-zinc-700 resize-y"
              />
            </div>

            <div>
              <label className="text-[10px] font-mono text-zinc-500 block mb-1 tracking-widest">
                ISRC CODE
              </label>
              <input
                type="text"
                value={isrcCode}
                onChange={(e) => setIsrcCode(e.target.value)}
                maxLength={12}
                placeholder="e.g. USRC17607839"
                className="w-full min-h-[44px] md:min-h-[36px] bg-transparent border border-zinc-800 text-xs font-mono px-2.5 py-2 outline-none focus:border-zinc-400 text-zinc-100 placeholder:text-zinc-700"
              />
            </div>

            <div>
              <label className="text-[10px] font-mono text-zinc-500 block mb-1 tracking-widest">
                COMPOSER
              </label>
              <input
                type="text"
                value={composer}
                onChange={(e) => setComposer(e.target.value)}
                maxLength={200}
                className="w-full min-h-[44px] md:min-h-[36px] bg-transparent border border-zinc-800 text-sm md:text-xs px-2.5 py-2 outline-none focus:border-zinc-400 text-zinc-100"
              />
            </div>

            <div>
              <label className="text-[10px] font-mono text-zinc-500 block mb-1 tracking-widest">
                LYRICIST
              </label>
              <input
                type="text"
                value={lyricist}
                onChange={(e) => setLyricist(e.target.value)}
                maxLength={200}
                className="w-full min-h-[44px] md:min-h-[36px] bg-transparent border border-zinc-800 text-sm md:text-xs px-2.5 py-2 outline-none focus:border-zinc-400 text-zinc-100"
              />
            </div>

            <div>
              <label className="text-[10px] font-mono text-zinc-500 block mb-1 tracking-widest">
                PRODUCER
              </label>
              <input
                type="text"
                value={producer}
                onChange={(e) => setProducer(e.target.value)}
                maxLength={200}
                className="w-full min-h-[44px] md:min-h-[36px] bg-transparent border border-zinc-800 text-sm md:text-xs px-2.5 py-2 outline-none focus:border-zinc-400 text-zinc-100"
              />
            </div>
          </div>
        )}
      </div>

      <div>
        <label className="text-[10px] font-mono text-zinc-500 block mb-1 tracking-widest">
          AUDIO FILE (MP3)
        </label>
        <label className="min-h-[48px] border border-zinc-800 hover:border-zinc-700 px-3 py-3 cursor-pointer text-center text-[11px] font-mono text-zinc-400 transition-colors flex items-center justify-center min-w-0">
          <input
            type="file"
            accept="audio/mpeg"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            required
            className="hidden"
          />
          <span className="truncate">{file ? file.name : '[ CHOOSE FILE ]'}</span>
        </label>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-[10px] font-mono text-zinc-500 tracking-widest">
            COVER ART (IMAGE)
          </label>
          {coverFile && (
            <button
              type="button"
              onClick={() => setCoverFile(null)}
              className="min-h-[32px] px-1 text-[10px] font-mono text-zinc-500 hover:text-accent transition-colors"
            >
              [ CLEAR ]
            </button>
          )}
        </div>
        <div className="flex items-stretch gap-3 min-w-0">
          {coverPreview && (
            <div className="w-12 h-12 border border-zinc-800 bg-zinc-900 shrink-0 overflow-hidden">
              <img
                src={coverPreview}
                alt="Cover preview"
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <label className="flex-1 min-w-0 min-h-[48px] border border-zinc-800 hover:border-zinc-700 px-3 py-3 cursor-pointer text-center text-[11px] font-mono text-zinc-400 transition-colors flex items-center justify-center">
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
              className="hidden"
            />
            <span className="truncate">{coverFile ? coverFile.name : '[ CHOOSE COVER ]'}</span>
          </label>
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="mt-2 min-h-[44px] bg-zinc-50 text-zinc-950 hover:bg-accent hover:text-white disabled:opacity-30 disabled:cursor-not-allowed text-xs font-bold font-mono py-2.5 tracking-widest transition-colors"
      >
        {loading ? 'WORKING...' : 'PUBLISH'}
      </button>

      {status && (
        <div
          className={`text-[10px] font-mono px-2.5 py-2 border leading-tight break-words ${
            status.type === 'error'
              ? 'border-accent text-accent bg-accent/5'
              : status.type === 'success'
              ? 'border-zinc-400 text-zinc-100 bg-zinc-900'
              : 'border-zinc-800 text-zinc-400'
          }`}
        >
          {status.msg}
        </div>
      )}
    </form>
  );
}
