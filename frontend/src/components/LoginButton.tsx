import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';

interface LoginButtonProps {
  stacked?: boolean;
  onAction?: () => void;
}

export function LoginButton({ stacked = false, onAction }: LoginButtonProps) {
  const { user, loginWithIssuer, logoutUser } = useAuth();
  const [issuer, setIssuer] = useState('https://solidcommunity.net');

  if (user) {
    if (stacked) {
      return (
        <div className="flex flex-col gap-2 w-full">
          <div
            className="text-xs font-mono text-zinc-300 truncate"
            title={user.webid}
          >
            {user.display_name}
          </div>
          <div className="text-[10px] font-mono text-zinc-600 truncate" title={user.webid}>
            {user.webid}
          </div>
          <button
            type="button"
            onClick={() => {
              logoutUser();
              onAction?.();
            }}
            className="w-full min-h-[44px] text-xs font-mono font-bold tracking-widest text-zinc-300 hover:text-accent border border-zinc-800 hover:border-accent px-3 py-2 transition-colors"
          >
            LOGOUT
          </button>
        </div>
      );
    }

    return (
      <div className="flex items-center gap-2 lg:gap-3 min-w-0">
        <span
          className="text-[11px] font-mono text-zinc-400 truncate max-w-[120px] xl:max-w-[180px]"
          title={user.webid}
        >
          {user.display_name}
        </span>
        <button
          type="button"
          onClick={logoutUser}
          className="min-h-[36px] text-[11px] font-mono text-zinc-400 hover:text-accent border border-zinc-800 hover:border-accent px-2.5 py-1 transition-colors shrink-0"
        >
          LOGOUT
        </button>
      </div>
    );
  }

  if (stacked) {
    return (
      <div className="flex flex-col gap-2 w-full">
        <input
          type="text"
          value={issuer}
          onChange={(e) => setIssuer(e.target.value)}
          placeholder="Solid issuer URL"
          className="w-full min-h-[44px] bg-transparent border border-zinc-800 text-xs font-mono px-3 py-2 outline-none focus:border-zinc-400 text-zinc-200 placeholder:text-zinc-700"
        />
        <button
          type="button"
          onClick={() => {
            loginWithIssuer(issuer);
            onAction?.();
          }}
          className="w-full min-h-[44px] text-xs font-mono bg-zinc-50 text-zinc-950 hover:bg-accent hover:text-white px-4 py-2 transition-colors font-bold tracking-widest"
        >
          LOGIN WITH POD
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <input
        type="text"
        value={issuer}
        onChange={(e) => setIssuer(e.target.value)}
        placeholder="issuer url"
        className="min-h-[36px] bg-transparent border border-zinc-800 text-[11px] font-mono px-2 py-1 w-36 xl:w-52 outline-none focus:border-zinc-400 text-zinc-300 placeholder:text-zinc-700"
      />
      <button
        type="button"
        onClick={() => loginWithIssuer(issuer)}
        className="min-h-[36px] text-[11px] font-mono bg-zinc-50 text-zinc-950 hover:bg-accent hover:text-white px-3 py-1 transition-colors font-bold shrink-0"
      >
        LOGIN
      </button>
    </div>
  );
}
