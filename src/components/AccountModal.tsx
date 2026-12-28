import React, { useState } from 'react';
import { LogOut, ShieldCheck, UserCheck } from 'lucide-react';
import { HorrorButton, HorrorModalShell, HorrorStatusBanner } from './ui/HorrorUI';

export interface AuthUserSession {
  token: string;
  user: {
    id: string;
    username: string;
    wallet?: { diamonds: number; ghostCores: number };
    ownedTitles?: string[];
    ownedDyes?: string[];
    inventory?: Record<string, number>;
  };
}

const LEGACY_AUTH_STORAGE_KEY = 'dlb_auth_session_v1';

// Bearer tokens stay strictly in JS memory (never stored in localStorage/sessionStorage).
export function loadStoredAuth(): AuthUserSession | null {
  try {
    localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY);
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return null;
}

interface AccountModalProps {
  session: AuthUserSession | null;
  onClose: () => void;
  onAuthChange: (next: AuthUserSession | null) => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  session,
  onClose,
  onAuthChange,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (username.trim().length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        token?: string;
        user?: AuthUserSession['user'];
        error?: string;
      };
      if (!res.ok || !data.ok || !data.token || !data.user) {
        setError(data.error || 'Authentication failed.');
      } else {
        const next: AuthUserSession = { token: data.token, user: data.user };
        onAuthChange(next);
        setPassword('');
        setNotice(mode === 'register' ? `Account created for ${data.user.username}.` : `Signed in as ${data.user.username}.`);
      }
    } catch {
      setError('Unable to reach server authentication endpoint.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    if (session?.token) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.token}` },
      }).catch(() => {});
    }
    try {
      localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY);
    } catch {
      // Ignore
    }
    onAuthChange(null);
    setNotice('Signed out cleanly.');
  };

  return (
    <HorrorModalShell
      ariaLabel="Account Login and Registration"
      title="Survivor Account"
      subtitle="Salted scrypt credentials validated by the Node.js server."
      maxWidthClass="max-w-md"
      onClose={onClose}
    >
      <div className="space-y-4 p-5">
        {error && <HorrorStatusBanner kind="error" message={error} onDismiss={() => setError(null)} />}
        {notice && <HorrorStatusBanner kind="success" message={notice} onDismiss={() => setNotice(null)} />}

        {session ? (
          <div className="space-y-4">
            <div className="border border-emerald-500/35 bg-[#0a1d17] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                <UserCheck className="h-4 w-4" /> Signed In
              </div>
              <div className="mt-2 font-display text-lg font-bold text-white">{session.user.username}</div>
              <div className="mt-0.5 font-mono-num text-[10px] text-[#94a3b8]">ID: {session.user.id}</div>
            </div>
            <HorrorButton variant="danger" onClick={() => void handleLogout()} className="w-full">
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </HorrorButton>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(null); }}
                className={`h-9 border text-xs font-semibold uppercase tracking-wider ${
                  mode === 'login' ? 'border-[#b82929] bg-[#241010] text-white' : 'border-white/12 bg-[#12161f] text-[#94a3b8]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setError(null); }}
                className={`h-9 border text-xs font-semibold uppercase tracking-wider ${
                  mode === 'register' ? 'border-[#b82929] bg-[#241010] text-white' : 'border-white/12 bg-[#12161f] text-[#94a3b8]'
                }`}
              >
                Register
              </button>
            </div>
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                  Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.slice(0, 20))}
                  placeholder="Letters, numbers, _ or -"
                  autoComplete="username"
                  className="h-10 w-full border border-white/18 bg-[#0f131a] px-3 text-xs text-white focus:border-[#b82929] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value.slice(0, 72))}
                  placeholder="6+ characters"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="h-10 w-full border border-white/18 bg-[#0f131a] px-3 text-xs text-white focus:border-[#b82929] focus:outline-none"
                />
              </div>
              <HorrorButton type="submit" variant="primary" loading={loading} className="w-full">
                <ShieldCheck className="h-3.5 w-3.5" />
                {mode === 'login' ? 'Sign In' : 'Create Account'}
              </HorrorButton>
            </form>
            <p className="text-[10px] leading-relaxed text-[#687385]">
              Accounts use salted scrypt hashing on the server. Session tokens stay in memory only and expire after 24 hours.
            </p>
          </>
        )}
      </div>
    </HorrorModalShell>
  );
};
