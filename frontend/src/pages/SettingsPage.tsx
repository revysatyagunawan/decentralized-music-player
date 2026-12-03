import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

export function SettingsPage() {
  const { user, isLoading, refresh } = useAuth();
  const { showToast } = useToast();

  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  useEffect(() => {
    if (user) {
      setDisplayName(user.display_name || '');
      setBio(user.bio || '');
    }
  }, [user]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedName = displayName.trim();
    if (!trimmedName) {
      setStatus({ type: 'error', msg: 'DISPLAY NAME CANNOT BE EMPTY' });
      return;
    }

    setSaving(true);
    setStatus(null);
    try {
      await api.patch('/api/users/me', {
        display_name: trimmedName,
        bio: bio.trim() || null,
      });
      await refresh();
      window.dispatchEvent(new Event('tracks:refresh'));
      setStatus({ type: 'success', msg: 'PROFILE UPDATED.' });
      showToast('Profile updated');
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'FAILED TO UPDATE PROFILE';
      setStatus({ type: 'error', msg: String(msg).toUpperCase() });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-zinc-950 text-zinc-50 min-w-0">
      <div className="max-w-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-4 mb-6">
          <div className="min-w-0">
            <div className="text-[10px] font-mono text-zinc-500 tracking-widest mb-1">
              // ACCOUNT
            </div>
            <h1 className="text-xl md:text-2xl font-sans font-bold tracking-tight">
              ARTIST IDENTITY & SETTINGS
            </h1>
          </div>
          {user && (
            <Link
              to={`/artists/${encodeURIComponent(user.webid)}`}
              className="min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center text-[10px] font-mono font-bold tracking-widest px-3 py-1.5 border border-zinc-800 text-zinc-300 hover:border-accent hover:text-accent transition-colors shrink-0"
            >
              VIEW PROFILE
            </Link>
          )}
        </div>

        {isLoading ? (
          <div className="text-xs font-mono text-zinc-500 py-8">
            LOADING SESSION...
          </div>
        ) : !user ? (
          <div className="border border-zinc-800 p-5 md:p-6 font-mono text-xs text-zinc-400 leading-relaxed">
            LOGIN REQUIRED TO EDIT YOUR ARTIST IDENTITY.
            <br />
            <span className="text-zinc-600">
              Connect your Solid WebID from the menu to manage your display name and bio.
            </span>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="border border-zinc-800 p-4 md:p-6 flex flex-col gap-6"
          >
            <div className="border-b border-zinc-800 pb-4">
              <div className="text-[10px] font-mono text-zinc-500 tracking-widest mb-1">
                SOLID WEBID (READ-ONLY)
              </div>
              <div className="text-xs font-mono text-zinc-300 break-all select-text">
                {user.webid}
              </div>
            </div>

            <div>
              <label
                htmlFor="settings-display-name"
                className="block text-[10px] font-mono text-zinc-500 tracking-widest mb-2"
              >
                DISPLAY NAME (ARTIST NAME)
              </label>
              <input
                id="settings-display-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                maxLength={200}
                placeholder="Enter artist name..."
                className="w-full min-h-[44px] bg-transparent border-0 border-b-2 border-zinc-700 focus:border-[#e8a44a] text-sm font-sans text-zinc-50 px-0 py-2 outline-none placeholder:text-zinc-700 transition-colors"
              />
              <div className="text-[10px] font-mono text-zinc-600 mt-1.5">
                Used automatically as your artist identity on all uploads and catalog tracks.
              </div>
            </div>

            <div>
              <label
                htmlFor="settings-bio"
                className="block text-[10px] font-mono text-zinc-500 tracking-widest mb-2"
              >
                BIO
              </label>
              <textarea
                id="settings-bio"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={4}
                maxLength={2000}
                placeholder="Write a short artist bio..."
                className="w-full bg-transparent border-0 border-b-2 border-zinc-700 focus:border-[#e8a44a] text-sm md:text-xs font-mono text-zinc-200 px-0 py-2 outline-none placeholder:text-zinc-700 resize-y transition-colors"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto min-h-[44px] bg-[#e8a44a] text-zinc-950 hover:bg-zinc-50 hover:text-zinc-950 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-mono font-bold tracking-widest px-6 py-2.5 border border-[#e8a44a] hover:border-zinc-50 transition-colors"
              >
                {saving ? 'SAVING...' : 'SAVE'}
              </button>

              {status && (
                <div
                  className={`text-[10px] font-mono px-3 py-2 border tracking-widest text-center sm:text-left ${
                    status.type === 'error'
                      ? 'border-accent text-accent'
                      : 'border-[#e8a44a] text-[#e8a44a]'
                  }`}
                >
                  {status.msg}
                </div>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
