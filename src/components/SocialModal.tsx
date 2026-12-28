import React, { useEffect, useState } from 'react';
import {
  Ban,
  Bell,
  Check,
  Flag,
  MessageSquare,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  HorrorButton,
  HorrorEmptyState,
  HorrorModalShell,
  HorrorStatusBanner,
} from './ui/HorrorUI';

const SOCIAL_KEY = 'dlb_social_state_v1';

interface FriendEntry {
  id: string;
  name: string;
  status: 'online' | 'offline' | 'blocked';
  addedAt: number;
}

interface SocialState {
  friends: FriendEntry[];
  notifications: Array<{ id: string; title: string; body: string; ts: number; read: boolean }>;
  reports: Array<{ id: string; target: string; ts: number }>;
}

function loadSocial(): SocialState {
  try {
    const raw = localStorage.getItem(SOCIAL_KEY);
    if (!raw) return { friends: [], notifications: [], reports: [] };
    const parsed = JSON.parse(raw) as Partial<SocialState>;
    return {
      friends: Array.isArray(parsed.friends) ? parsed.friends : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
    };
  } catch {
    return { friends: [], notifications: [], reports: [] };
  }
}

interface SocialModalProps {
  activeRoomCode: string | null;
  claimableCount: number;
  connected: boolean;
  onClose: () => void;
  onJoinCode: (code: string) => void;
  onOpenEvents: () => void;
}

export const SocialModal: React.FC<SocialModalProps> = ({
  activeRoomCode,
  claimableCount,
  connected,
  onClose,
  onJoinCode,
  onOpenEvents,
}) => {
  const [tab, setTab] = useState<'friends' | 'messages' | 'notifications'>('friends');
  const [state, setState] = useState<SocialState>(() => loadSocial());
  const [friendDraft, setFriendDraft] = useState('');
  const [codeDraft, setCodeDraft] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error' | 'info'; message: string } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(SOCIAL_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const handleAddFriend = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = friendDraft.trim().slice(0, 22);
    if (cleaned.length < 2) {
      setFeedback({ kind: 'error', message: 'Enter at least 2 characters for a friend name or ID.' });
      return;
    }
    if (state.friends.some((f) => f.name.toLowerCase() === cleaned.toLowerCase())) {
      setFeedback({ kind: 'info', message: `${cleaned} is already in your list.` });
      return;
    }
    setState((prev) => ({
      ...prev,
      friends: [
        { id: `fr_${Date.now().toString(36)}`, name: cleaned, status: 'offline', addedAt: Date.now() },
        ...prev.friends,
      ],
      notifications: [
        {
          id: `nt_${Date.now().toString(36)}`,
          title: 'Friend Saved',
          body: `Added ${cleaned} to your local survivor contact book.`,
          ts: Date.now(),
          read: false,
        },
        ...prev.notifications.slice(0, 24),
      ],
    }));
    setFriendDraft('');
    setFeedback({ kind: 'success', message: `Saved ${cleaned} to Friends.` });
  };

  const handleToggleBlock = (id: string) => {
    setState((prev) => ({
      ...prev,
      friends: prev.friends.map((f) =>
        f.id === id ? { ...f, status: f.status === 'blocked' ? 'offline' : 'blocked' } : f
      ),
    }));
    setFeedback({ kind: 'info', message: 'Updated contact status.' });
  };

  const handleReport = (name: string) => {
    setState((prev) => ({
      ...prev,
      reports: [{ id: `rp_${Date.now().toString(36)}`, target: name, ts: Date.now() }, ...prev.reports],
    }));
    setFeedback({ kind: 'success', message: `Logged local report for ${name}.` });
  };

  const handleRemove = (id: string) => {
    setState((prev) => ({
      ...prev,
      friends: prev.friends.filter((f) => f.id !== id),
    }));
  };

  const handleMarkAllRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  const handleJoinRoomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeDraft.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (cleaned.length < 4) {
      setFeedback({ kind: 'error', message: 'Enter a valid 4–6 character room code.' });
      return;
    }
    onJoinCode(cleaned);
    setCodeDraft('');
    onClose();
  };

  const unread = state.notifications.filter((n) => !n.read).length + (claimableCount > 0 ? 1 : 0);

  return (
    <HorrorModalShell
      ariaLabel="Friends, Messages and Notifications"
      title="Social & Comms"
      subtitle="Contact book, room invites, and event notifications."
      maxWidthClass="max-w-2xl"
      onClose={onClose}
    >
      <div className="flex gap-1 border-b border-white/10 bg-[#0b0f16] px-4 py-2 sm:px-5">
        <button
          type="button"
          onClick={() => setTab('friends')}
          className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider ${
            tab === 'friends' ? 'border-[#b82929] bg-[#241010] text-white' : 'border-white/12 bg-[#12161f] text-[#94a3b8]'
          }`}
        >
          <Users className="h-3.5 w-3.5" /> Friends ({state.friends.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('messages')}
          className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider ${
            tab === 'messages' ? 'border-[#b82929] bg-[#241010] text-white' : 'border-white/12 bg-[#12161f] text-[#94a3b8]'
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" /> Join / Invites
        </button>
        <button
          type="button"
          onClick={() => setTab('notifications')}
          className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider ${
            tab === 'notifications' ? 'border-[#b82929] bg-[#241010] text-white' : 'border-white/12 bg-[#12161f] text-[#94a3b8]'
          }`}
        >
          <Bell className="h-3.5 w-3.5" /> Alerts {unread > 0 ? `(${unread})` : ''}
        </button>
      </div>

      <div className="horror-scroll flex-1 space-y-4 p-4 sm:p-5">
        {feedback && (
          <HorrorStatusBanner
            kind={feedback.kind}
            message={feedback.message}
            onDismiss={() => setFeedback(null)}
          />
        )}

        {tab === 'friends' && (
          <div className="space-y-3">
            <form onSubmit={handleAddFriend} className="flex gap-2">
              <input
                type="text"
                value={friendDraft}
                onChange={(e) => setFriendDraft(e.target.value.slice(0, 22))}
                placeholder="Add survivor callsign or player ID"
                className="h-10 flex-1 border border-white/18 bg-[#0f131a] px-3 text-xs text-white placeholder:text-[#687385] focus:border-[#b82929] focus:outline-none"
              />
              <HorrorButton type="submit" variant="primary">
                <UserPlus className="h-3.5 w-3.5" /> Add
              </HorrorButton>
            </form>

            {state.friends.length === 0 ? (
              <HorrorEmptyState
                icon={<Users className="h-7 w-7" />}
                title="No saved friends yet"
                description="Save teammate callsigns here. Live multi-device friend sync requires optional cloud database setup."
              />
            ) : (
              <div className="space-y-2">
                {state.friends.map((f) => (
                  <div
                    key={f.id}
                    className="flex flex-wrap items-center justify-between gap-2 border border-white/10 bg-[#0f131a] px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <div className={`font-semibold ${f.status === 'blocked' ? 'text-[#687385] line-through' : 'text-white'}`}>
                        {f.name}
                      </div>
                      <div className="text-[10px] uppercase tracking-wider text-[#687385]">
                        {f.status === 'blocked' ? 'Blocked' : 'Saved contact'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleBlock(f.id)}
                        title={f.status === 'blocked' ? 'Unblock' : 'Block'}
                        className="flex h-8 w-8 items-center justify-center border border-white/12 bg-[#141922] text-[#94a3b8] hover:text-white"
                      >
                        <Ban className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReport(f.name)}
                        title="Report"
                        className="flex h-8 w-8 items-center justify-center border border-white/12 bg-[#141922] text-[#94a3b8] hover:text-amber-300"
                      >
                        <Flag className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemove(f.id)}
                        title="Remove"
                        className="flex h-8 w-8 items-center justify-center border border-white/12 bg-[#141922] text-[#94a3b8] hover:text-red-300"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'messages' && (
          <div className="space-y-3">
            {activeRoomCode && (
              <div className="border border-emerald-500/35 bg-[#0a1d17] p-3 text-xs text-emerald-100">
                Active party room: <strong className="font-mono-num tracking-widest">{activeRoomCode}</strong>. Use the in-lobby squad chat drawer to message connected teammates live.
              </div>
            )}
            <form onSubmit={handleJoinRoomSubmit} className="space-y-2 border border-white/12 bg-[#0f131a] p-4">
              <div className="text-xs font-semibold text-white uppercase tracking-wider">
                Join Party by Room Code
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={codeDraft}
                  onChange={(e) => setCodeDraft(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                  placeholder="Enter 6-char code"
                  maxLength={6}
                  className="h-10 flex-1 border border-white/18 bg-[#0b0e13] px-3 font-mono-num text-xs uppercase tracking-widest text-white placeholder:text-[#687385] focus:border-[#b82929] focus:outline-none"
                />
                <HorrorButton type="submit" variant="primary" disabled={!connected}>
                  Join
                </HorrorButton>
              </div>
              {!connected && (
                <p className="text-[11px] text-amber-300">Server offline — reconnect to join live rooms.</p>
              )}
            </form>
          </div>
        )}

        {tab === 'notifications' && (
          <div className="space-y-2.5">
            {claimableCount > 0 && (
              <div className="flex items-center justify-between gap-2 border border-[#d69e2e]/45 bg-[#191308] p-3 text-xs">
                <div>
                  <div className="font-semibold text-[#ffd873]">Claimable Rewards Available</div>
                  <div className="text-[11px] text-[#cbd5e1]">
                    You have {claimableCount} daily reward(s) or pass tier(s) ready.
                  </div>
                </div>
                <HorrorButton variant="primary" onClick={() => { onClose(); onOpenEvents(); }}>
                  Open
                </HorrorButton>
              </div>
            )}

            {state.notifications.length > 0 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 text-[11px] text-[#94a3b8] hover:text-white"
                >
                  <Check className="h-3 w-3" /> Mark all read
                </button>
              </div>
            )}

            {state.notifications.length === 0 && claimableCount === 0 ? (
              <HorrorEmptyState
                icon={<Bell className="h-7 w-7" />}
                title="No alerts"
                description="Room invites, contact updates, and reward alerts appear here."
              />
            ) : (
              state.notifications.map((n) => (
                <div
                  key={n.id}
                  className={`border p-3 text-xs ${
                    n.read ? 'border-white/8 bg-[#0c0f14] text-[#94a3b8]' : 'border-[#94a3b8]/30 bg-[#12161f] text-white'
                  }`}
                >
                  <div className="font-semibold">{n.title}</div>
                  <div className="mt-0.5 text-[11px] text-[#9aa3b2]">{n.body}</div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </HorrorModalShell>
  );
};
