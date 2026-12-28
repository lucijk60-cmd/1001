import React, { useState } from 'react';
import {
  CloudDownload,
  CloudUpload,
  Flag,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { SaveData } from '../game/types';
import { useFirebase } from '../firebase/FirebaseProvider';
import {
  listMyReports,
  loadCloudSave,
  submitCloudReport,
  syncUserProfileAndSave,
  updateReportStatusAdmin,
  type CloudReportRecord,
  type CloudSaveSnapshot,
} from '../firebase/cloudSync';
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
  save: SaveData;
  session: AuthUserSession | null;
  onClose: () => void;
  onAuthChange: (next: AuthUserSession | null) => void;
  onApplyCloudSave: (snapshot: CloudSaveSnapshot) => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  save,
  session,
  onClose,
  onAuthChange,
  onApplyCloudSave,
}) => {
  const { user: fbUser, authReady, isAdmin, signInGoogle, signOutGoogle } = useFirebase();
  const [section, setSection] = useState<'cloud' | 'server' | 'reports'>('cloud');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Report & Admin Moderation state
  const [reportTarget, setReportTarget] = useState('');
  const [reportReason, setReportReason] = useState<'cheating' | 'harassment' | 'bug_exploit' | 'other'>('cheating');
  const [reportDetails, setReportDetails] = useState('');
  const [reports, setReports] = useState<CloudReportRecord[]>([]);
  const [reportsLoaded, setReportsLoaded] = useState(false);

  const handleGoogleSignIn = async () => {
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const signedIn = await signInGoogle();
      setNotice(`Connected to Firebase as ${signedIn.displayName || signedIn.email || 'Survivor'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setError(null);
    setNotice(null);
    await signOutGoogle();
    setReports([]);
    setReportsLoaded(false);
    setNotice('Signed out from Firebase.');
  };

  const handleUploadCloud = async () => {
    if (!fbUser) return;
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      await syncUserProfileAndSave(fbUser, save);
      setNotice('Progress synced to Firestore cloud save.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cloud upload failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadCloud = async () => {
    if (!fbUser) return;
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const snap = await loadCloudSave(fbUser);
      if (!snap) {
        setNotice('No cloud save found yet. Upload your progress first.');
      } else {
        onApplyCloudSave(snap);
        setNotice('Loaded cloud save from Firestore.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cloud restore failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadReports = async () => {
    if (!fbUser) return;
    setError(null);
    setLoading(true);
    try {
      const list = await listMyReports(fbUser, isAdmin);
      setReports(list);
      setReportsLoaded(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reports.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbUser) return;
    if (reportTarget.trim().length < 2) {
      setError('Enter the player name or issue label (2+ characters).');
      return;
    }
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const id = await submitCloudReport(fbUser, {
        targetName: reportTarget,
        reason: reportReason,
        details: reportDetails,
      });
      setReportTarget('');
      setReportDetails('');
      setNotice(`Report submitted (${id}).`);
      await handleLoadReports();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Report submission failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResolveReport = async (id: string) => {
    setError(null);
    setLoading(true);
    try {
      await updateReportStatusAdmin(id, 'resolved', 'Reviewed and closed by admin.');
      await handleLoadReports();
      setNotice(`Marked ${id} resolved.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update report.');
    } finally {
      setLoading(false);
    }
  };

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
      ariaLabel="Account, Cloud Save and Moderation"
      title="Survivor Account"
      subtitle="Firebase Cloud Save (Google) & Authoritative Server Shop Account."
      maxWidthClass="max-w-lg"
      onClose={onClose}
    >
      <div className="space-y-4 p-5">
        <div className="grid grid-cols-3 gap-1.5">
          {([
            ['cloud', 'Cloud Save'],
            ['server', 'Shop Account'],
            ['reports', isAdmin ? 'Admin Reports' : 'Report'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setSection(key);
                setError(null);
                setNotice(null);
                if (key === 'reports' && fbUser && !reportsLoaded) {
                  void handleLoadReports();
                }
              }}
              className={`h-9 border text-[11px] font-semibold uppercase tracking-wider ${
                section === key
                  ? 'border-[#b82929] bg-[#241010] text-white'
                  : 'border-white/12 bg-[#12161f] text-[#94a3b8]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {error && <HorrorStatusBanner kind="error" message={error} onDismiss={() => setError(null)} />}
        {notice && <HorrorStatusBanner kind="success" message={notice} onDismiss={() => setNotice(null)} />}

        {section === 'cloud' && (
          <div className="space-y-3">
            {!authReady ? (
              <div className="py-6 text-center text-xs text-[#94a3b8]">Checking Firebase session…</div>
            ) : fbUser ? (
              <>
                <div className="border border-emerald-500/35 bg-[#0a1d17] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                      <UserCheck className="h-4 w-4" /> Google Connected
                    </div>
                    {isAdmin && (
                      <span className="border border-amber-400/50 bg-[#2b200a] px-2 py-0.5 text-[10px] font-bold uppercase text-amber-200">
                        Admin
                      </span>
                    )}
                  </div>
                  <div className="mt-2 font-display text-lg font-bold text-white">
                    {fbUser.displayName || 'Survivor'}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#94a3b8]">{fbUser.email}</div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <HorrorButton variant="primary" loading={loading} onClick={() => void handleUploadCloud()}>
                    <CloudUpload className="h-3.5 w-3.5" /> Save to Cloud
                  </HorrorButton>
                  <HorrorButton variant="steel" loading={loading} onClick={() => void handleDownloadCloud()}>
                    <CloudDownload className="h-3.5 w-3.5" /> Load Cloud Save
                  </HorrorButton>
                </div>
                <HorrorButton variant="danger" onClick={() => void handleGoogleSignOut()} className="w-full">
                  <LogOut className="h-3.5 w-3.5" /> Sign Out Google
                </HorrorButton>
              </>
            ) : (
              <div className="space-y-3 border border-white/12 bg-[#0f131a] p-4">
                <p className="text-xs leading-relaxed text-[#cbd5e1]">
                  Sign in with Google to back up your survivor profile, Diamonds, Ghost Cores (kept separate), and extraction receipts to Firestore.
                </p>
                <HorrorButton variant="primary" loading={loading} onClick={() => void handleGoogleSignIn()} className="w-full">
                  <ShieldCheck className="h-3.5 w-3.5" /> Continue with Google
                </HorrorButton>
              </div>
            )}
          </div>
        )}

        {section === 'server' && (
          session ? (
            <div className="space-y-4">
              <div className="border border-emerald-500/35 bg-[#0a1d17] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                  <UserCheck className="h-4 w-4" /> Signed In (Shop Ledger)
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
          )
        )}

        {section === 'reports' && (
          !fbUser ? (
            <div className="space-y-3 border border-white/12 bg-[#0f131a] p-4 text-xs text-[#cbd5e1]">
              <p>Sign in with Google on the Cloud Save tab to submit or view moderation reports.</p>
              <HorrorButton variant="primary" onClick={() => setSection('cloud')}>
                Go to Cloud Save
              </HorrorButton>
            </div>
          ) : (
            <div className="space-y-4">
              <form onSubmit={(e) => void handleSubmitReport(e)} className="space-y-2.5 border border-white/12 bg-[#0f131a] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white">
                  <Flag className="h-3.5 w-3.5 text-[#ef4444]" /> Submit Report
                </div>
                <input
                  type="text"
                  value={reportTarget}
                  onChange={(e) => setReportTarget(e.target.value.slice(0, 32))}
                  placeholder="Player name or bug location"
                  className="h-9 w-full border border-white/15 bg-[#0b0e13] px-2.5 text-xs text-white focus:border-[#b82929] focus:outline-none"
                />
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value as 'cheating' | 'harassment' | 'bug_exploit' | 'other')}
                  className="h-9 w-full border border-white/15 bg-[#0b0e13] px-2.5 text-xs text-white focus:border-[#b82929] focus:outline-none"
                >
                  <option value="cheating">Cheating / Exploit</option>
                  <option value="harassment">Harassment</option>
                  <option value="bug_exploit">Bug / Map Issue</option>
                  <option value="other">Other</option>
                </select>
                <textarea
                  rows={2}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value.slice(0, 500))}
                  placeholder="Short details (max 500 chars)"
                  className="w-full border border-white/15 bg-[#0b0e13] px-2.5 py-2 text-xs text-white focus:border-[#b82929] focus:outline-none"
                />
                <HorrorButton type="submit" variant="primary" loading={loading} className="w-full">
                  Submit Report
                </HorrorButton>
              </form>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    {isAdmin ? 'All Reports (Admin)' : 'My Submitted Reports'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleLoadReports()}
                    className="text-[10px] text-[#cbd5e1] underline hover:text-white"
                  >
                    Refresh
                  </button>
                </div>
                {reports.length === 0 ? (
                  <div className="border border-white/10 bg-[#0b0e13] p-3 text-center text-[11px] text-[#687385]">
                    No reports loaded.
                  </div>
                ) : (
                  <div className="max-h-40 space-y-1.5 overflow-y-auto">
                    {reports.map((r) => (
                      <div key={r.id} className="flex items-start justify-between gap-2 border border-white/10 bg-[#0f131a] p-2.5 text-[11px]">
                        <div className="min-w-0">
                          <div className="font-semibold text-white">
                            {r.targetName}{' '}
                            <span className="ml-1 text-[10px] uppercase text-[#94a3b8]">({r.status})</span>
                          </div>
                          <div className="text-[#94a3b8]">{r.details || r.reason}</div>
                        </div>
                        {isAdmin && r.status !== 'resolved' && (
                          <HorrorButton variant="steel" onClick={() => void handleResolveReport(r.id)}>
                            Resolve
                          </HorrorButton>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )
        )}
      </div>
    </HorrorModalShell>
  );
};
