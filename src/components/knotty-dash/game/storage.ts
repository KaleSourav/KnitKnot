import {
  COSMETIC_CATALOG,
  createDailyMissions,
  DEFAULT_EQUIPPED,
  getTodayDateKey,
} from './rules';
import { sanitizeNickname } from './scoreValidation';
import type {
  AudioSettings,
  CosmeticSlot,
  LeaderboardEntry,
  LeaderboardPeriod,
  PersonalRecords,
  ScoreSubmissionPayload,
} from './types';

const RECORDS_KEY = 'knotsnco_knotty_dash_records_v1';
const AUDIO_KEY = 'knotsnco_knotty_dash_audio_v1';
const LOCAL_LB_KEY = 'knotsnco_knotty_dash_local_lb_v1';

function generateAnonymousPlayerId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `kn_${ts}_${rand}`;
}

export function createInitialRecords(): PersonalRecords {
  const defaultUnlocked = COSMETIC_CATALOG.filter((c) => c.cost === 0).map((c) => c.id);
  return {
    playerId: generateAnonymousPlayerId(),
    nickname: 'Crochet Runner',
    playerNameConfirmed: false,
    playerBestsByName: {},
    personalBest: 0,
    highestDistance: 0,
    highestFlowerCount: 0,
    totalGamesPlayed: 0,
    totalFlowersCollected: 0,
    totalBouquetsCollected: 0,
    totalYarnCollected: 0,
    totalGoldenFlowers: 0,
    bestSpeed: 0,
    bestDurationSec: 0,
    bestCleanDistance: 0,
    yarnBalance: 35, // starter spools so players can immediately try customizing
    unlockedCosmetics: defaultUnlocked,
    equippedCosmetics: { ...DEFAULT_EQUIPPED },
    unlockedAchievements: [],
    dailyMissionDate: getTodayDateKey(),
    dailyMissions: createDailyMissions(),
  };
}

export function loadPersonalRecords(): PersonalRecords {
  const fallback = createInitialRecords();
  try {
    const raw = window.localStorage.getItem(RECORDS_KEY);
    if (!raw) {
      savePersonalRecords(fallback);
      return fallback;
    }
    const parsed = JSON.parse(raw) as Partial<PersonalRecords>;
    const today = getTodayDateKey();
    const missions =
      parsed.dailyMissionDate === today && Array.isArray(parsed.dailyMissions) && parsed.dailyMissions.length > 0
        ? parsed.dailyMissions
        : createDailyMissions();

    const defaultUnlocked = COSMETIC_CATALOG.filter((c) => c.cost === 0).map((c) => c.id);
    const unlockedSet = new Set([
      ...defaultUnlocked,
      ...(Array.isArray(parsed.unlockedCosmetics) ? parsed.unlockedCosmetics : []),
    ]);

    const cleanedNickname = sanitizeNickname(parsed.nickname ?? fallback.nickname);
    const inferredConfirmed =
      typeof parsed.playerNameConfirmed === 'boolean'
        ? parsed.playerNameConfirmed
        : cleanedNickname !== 'Crochet Runner' && cleanedNickname.length > 0;

    const merged: PersonalRecords = {
      ...fallback,
      ...parsed,
      playerId: typeof parsed.playerId === 'string' && parsed.playerId.length >= 6 ? parsed.playerId : fallback.playerId,
      nickname: cleanedNickname,
      playerNameConfirmed: inferredConfirmed,
      playerBestsByName:
        parsed.playerBestsByName && typeof parsed.playerBestsByName === 'object'
          ? parsed.playerBestsByName
          : {},
      unlockedCosmetics: Array.from(unlockedSet),
      equippedCosmetics: {
        ...DEFAULT_EQUIPPED,
        ...(parsed.equippedCosmetics ?? {}),
      },
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
      dailyMissionDate: today,
      dailyMissions: missions,
    };
    return merged;
  } catch {
    return fallback;
  }
}

export function savePersonalRecords(records: PersonalRecords): void {
  try {
    window.localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota issues cleanly
  }
}

export function loadAudioSettings(): AudioSettings {
  const defaults: AudioSettings = {
    musicEnabled: true,
    sfxEnabled: true,
    musicVolume: 0.42,
    sfxVolume: 0.65,
  };
  try {
    const raw = window.localStorage.getItem(AUDIO_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      musicEnabled: parsed.musicEnabled ?? defaults.musicEnabled,
      sfxEnabled: parsed.sfxEnabled ?? defaults.sfxEnabled,
      musicVolume:
        typeof parsed.musicVolume === 'number' ? Math.max(0, Math.min(1, parsed.musicVolume)) : defaults.musicVolume,
      sfxVolume:
        typeof parsed.sfxVolume === 'number' ? Math.max(0, Math.min(1, parsed.sfxVolume)) : defaults.sfxVolume,
    };
  } catch {
    return defaults;
  }
}

export function saveAudioSettings(settings: AudioSettings): void {
  try {
    window.localStorage.setItem(AUDIO_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function unlockOrEquipCosmetic(
  records: PersonalRecords,
  itemId: string,
): { updated: PersonalRecords; status: 'equipped' | 'unlocked_and_equipped' | 'insufficient_yarn' | 'not_found' } {
  const item = COSMETIC_CATALOG.find((c) => c.id === itemId);
  if (!item) return { updated: records, status: 'not_found' };

  const alreadyUnlocked = records.unlockedCosmetics.includes(item.id);
  const slot: CosmeticSlot = item.slot;

  if (alreadyUnlocked) {
    const updated: PersonalRecords = {
      ...records,
      equippedCosmetics: {
        ...records.equippedCosmetics,
        [slot]: item.id,
      },
    };
    savePersonalRecords(updated);
    return { updated, status: 'equipped' };
  }

  if (records.yarnBalance < item.cost) {
    return { updated: records, status: 'insufficient_yarn' };
  }

  const updated: PersonalRecords = {
    ...records,
    yarnBalance: records.yarnBalance - item.cost,
    unlockedCosmetics: [...records.unlockedCosmetics, item.id],
    equippedCosmetics: {
      ...records.equippedCosmetics,
      [slot]: item.id,
    },
  };
  savePersonalRecords(updated);
  return { updated, status: 'unlocked_and_equipped' };
}

export function claimDailyMission(records: PersonalRecords, missionId: string): PersonalRecords {
  const target = records.dailyMissions.find((m) => m.id === missionId);
  if (!target || target.claimed || target.progress < target.target) {
    return records;
  }
  const updated: PersonalRecords = {
    ...records,
    yarnBalance: records.yarnBalance + target.rewardYarn,
    dailyMissions: records.dailyMissions.map((m) =>
      m.id === missionId ? { ...m, claimed: true } : m,
    ),
  };
  savePersonalRecords(updated);
  return updated;
}

function loadLocalLeaderboardBackup(): LeaderboardEntry[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_LB_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LeaderboardEntry[]) : [];
  } catch {
    return [];
  }
}

function saveLocalLeaderboardBackup(entry: LeaderboardEntry): void {
  try {
    const existing = loadLocalLeaderboardBackup();
    existing.push(entry);
    existing.sort((a, b) => b.score - a.score);
    window.localStorage.setItem(LOCAL_LB_KEY, JSON.stringify(existing.slice(0, 30)));
  } catch {
    // Ignore storage errors
  }
}

export async function fetchLeaderboardFromApi(
  period: LeaderboardPeriod,
  currentPlayerId: string,
): Promise<{
  entries: LeaderboardEntry[];
  storageMode: 'upstash-redis' | 'local-server' | 'local-browser';
}> {
  try {
    const res = await fetch(`/api/game/leaderboard?period=${encodeURIComponent(period)}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      entries: LeaderboardEntry[];
      storageMode: 'upstash-redis' | 'local-server';
    };
    return {
      storageMode: data.storageMode ?? 'local-server',
      entries: (data.entries ?? []).map((e) => ({
        ...e,
        isCurrentPlayer: e.playerId === currentPlayerId,
      })),
    };
  } catch {
    const local = loadLocalLeaderboardBackup()
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)
      .map((e) => ({ ...e, isCurrentPlayer: e.playerId === currentPlayerId }));
    return { entries: local, storageMode: 'local-browser' };
  }
}

export async function submitScoreToApi(
  payload: ScoreSubmissionPayload,
): Promise<{ ok: boolean; error?: string; rank?: number | null; entry?: LeaderboardEntry }> {
  const localEntry: LeaderboardEntry = {
    id: `local_${Date.now()}`,
    playerId: payload.playerId,
    nickname: sanitizeNickname(payload.nickname),
    score: Math.round(payload.score),
    distance: Math.round(payload.distance),
    flowers: payload.flowers,
    bouquets: payload.bouquets,
    createdAt: new Date().toISOString(),
    isCurrentPlayer: true,
  };
  saveLocalLeaderboardBackup(localEntry);

  try {
    const res = await fetch('/api/game/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      rank?: number | null;
      entry?: LeaderboardEntry;
    };
    if (!res.ok) {
      return { ok: false, error: data.error ?? 'Could not save score to leaderboard.' };
    }
    return { ok: true, rank: data.rank ?? null, entry: data.entry ?? localEntry };
  } catch {
    return { ok: true, rank: null, entry: localEntry };
  }
}
