import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { CharacterId, SaveData } from '../game/types';
import { db, handleFirestoreError, OperationType } from './index';

const VALID_CHARACTER_IDS = new Set<CharacterId>(['vex', 'mara', 'kael', 'dante']);
const ID_SAFE = /^[a-zA-Z0-9_-]{1,128}$/;

function safeName(name: string): string {
  const cleaned = name.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, 24);
  return cleaned.length >= 2 ? cleaned : 'Survivor';
}

function safeCharId(id: string): CharacterId {
  return VALID_CHARACTER_IDS.has(id as CharacterId) ? (id as CharacterId) : 'vex';
}

function safeTitle(title: string | undefined): string {
  return (title ?? '').replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, 32);
}

function clampInt(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

export interface CloudSaveSnapshot {
  playerName: string;
  selectedCharacterId: CharacterId;
  diamondWallet: number;
  ghostCores: number;
  level: number;
  xp: number;
  kills: number;
  wins: number;
  bestPlacement: number;
  activeTitle: string;
}

export async function syncUserProfileAndSave(user: User, save: SaveData): Promise<void> {
  if (!user.emailVerified || !ID_SAFE.test(user.uid)) return;

  const playerName = safeName(save.playerName || user.displayName || 'Survivor');
  const selectedCharacterId = safeCharId(save.selectedCharacter);
  const activeTitle = safeTitle(save.freeFireMeta?.activeTitle);
  const level = clampInt(save.rank ?? 1, 1, 500);
  const xp = clampInt(save.xp ?? 0, 0, 100_000_000);
  const kills = clampInt(save.brStats?.playerKills ?? 0, 0, 1_000_000);
  const wins = clampInt(save.brStats?.wins ?? 0, 0, 1_000_000);
  const bestPlacement = wins > 0 ? 1 : (save.brStats?.topTenFinishes ?? 0) > 0 ? 10 : 50;
  const diamondWallet = clampInt(save.diamondWallet, 0, 100_000_000);
  const ghostCores = clampInt(save.ghostCores, 0, 100_000_000);

  // 1. Public non-PII profile
  const publicPath = `users/${user.uid}/public/profile`;
  try {
    const ref = doc(db, 'users', user.uid, 'public', 'profile');
    const snap = await getDoc(ref);
    const payload = {
      playerName,
      selectedCharacterId,
      activeTitle,
      level,
      kills,
      wins,
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ownerUid: user.uid, ...payload });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, publicPath);
  }

  // 2. Private isolated PII document
  const privatePath = `users/${user.uid}/private/info`;
  try {
    const ref = doc(db, 'users', user.uid, 'private', 'info');
    const snap = await getDoc(ref);
    const email = (user.email ?? 'unknown@example.com').slice(0, 160);
    if (snap.exists()) {
      await updateDoc(ref, { email, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ownerUid: user.uid,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, privatePath);
  }

  // 3. Cross-device progression save (Diamonds & Ghost Cores strictly separate)
  const savePath = `users/${user.uid}/saves/main`;
  try {
    const ref = doc(db, 'users', user.uid, 'saves', 'main');
    const snap = await getDoc(ref);
    const fields = {
      playerName,
      selectedCharacterId,
      diamondWallet,
      ghostCores,
      level,
      xp,
      kills,
      wins,
      bestPlacement,
      activeTitle,
      schemaVersion: 1,
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(ref, fields);
    } else {
      await setDoc(ref, {
        ownerUid: user.uid,
        ...fields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, savePath);
  }
}

export async function loadCloudSave(user: User): Promise<CloudSaveSnapshot | null> {
  if (!ID_SAFE.test(user.uid)) return null;
  const savePath = `users/${user.uid}/saves/main`;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid, 'saves', 'main'));
    if (!snap.exists()) return null;
    const d = snap.data() as Partial<CloudSaveSnapshot>;
    return {
      playerName: safeName(String(d.playerName ?? 'Survivor')),
      selectedCharacterId: safeCharId(String(d.selectedCharacterId ?? 'vex')),
      diamondWallet: clampInt(Number(d.diamondWallet ?? 0), 0, 100_000_000),
      ghostCores: clampInt(Number(d.ghostCores ?? 0), 0, 100_000_000),
      level: clampInt(Number(d.level ?? 1), 1, 500),
      xp: clampInt(Number(d.xp ?? 0), 0, 100_000_000),
      kills: clampInt(Number(d.kills ?? 0), 0, 1_000_000),
      wins: clampInt(Number(d.wins ?? 0), 0, 1_000_000),
      bestPlacement: clampInt(Number(d.bestPlacement ?? 50), 1, 50),
      activeTitle: safeTitle(d.activeTitle),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, savePath);
  }
}

export async function recordExtractionRunToFirestore(
  user: User,
  payload: {
    runId: string;
    outcome: 'extracted' | 'died';
    diamondCollected: boolean;
    diamondValue: number;
    diamondRetained: number;
    diamondLost: number;
    ghostCoresEarned: number;
  }
): Promise<void> {
  if (!user.emailVerified || !ID_SAFE.test(user.uid)) return;
  const cleanRunId = payload.runId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (cleanRunId.length < 6) return;
  const path = `users/${user.uid}/runs/${cleanRunId}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'runs', cleanRunId), {
      ownerUid: user.uid,
      runId: cleanRunId,
      outcome: payload.outcome,
      diamondCollected: Boolean(payload.diamondCollected),
      diamondValue: clampInt(payload.diamondValue, 0, 1500),
      diamondRetained: clampInt(payload.diamondRetained, 0, 1500),
      diamondLost: clampInt(payload.diamondLost, 0, 1500),
      ghostCoresEarned: clampInt(payload.ghostCoresEarned, 0, 2500),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function submitCloudReport(
  user: User,
  input: {
    targetName: string;
    reason: 'cheating' | 'harassment' | 'bug_exploit' | 'other';
    details: string;
  }
): Promise<string> {
  if (!user.emailVerified || !ID_SAFE.test(user.uid)) {
    throw new Error('Verified Google sign-in is required to submit a report.');
  }
  const reportId = `rpt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `reports/${reportId}`;
  try {
    await setDoc(doc(db, 'reports', reportId), {
      reporterUid: user.uid,
      targetName: input.targetName.trim().slice(0, 32) || 'Unknown',
      reason: input.reason,
      details: input.details.trim().slice(0, 500),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return reportId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export interface CloudReportRecord {
  id: string;
  targetName: string;
  reason: string;
  details: string;
  status: 'open' | 'reviewing' | 'resolved';
  adminNote?: string;
}

export async function listMyReports(user: User, isAdminView = false): Promise<CloudReportRecord[]> {
  const path = 'reports';
  try {
    const q = isAdminView
      ? query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(25))
      : query(
          collection(db, 'reports'),
          where('reporterUid', '==', user.uid),
          orderBy('createdAt', 'desc'),
          limit(20)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        targetName: String(data.targetName ?? ''),
        reason: String(data.reason ?? 'other'),
        details: String(data.details ?? ''),
        status: (data.status as CloudReportRecord['status']) ?? 'open',
        adminNote: typeof data.adminNote === 'string' ? data.adminNote : undefined,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateReportStatusAdmin(
  reportId: string,
  status: 'reviewing' | 'resolved',
  adminNote: string
): Promise<void> {
  if (!ID_SAFE.test(reportId)) return;
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      adminNote: adminNote.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
