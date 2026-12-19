import { useEffect, useState } from 'react';
import { Award, Check, Lock, Palette, Trophy, X } from 'lucide-react';
import {
  ACHIEVEMENTS,
  COSMETIC_CATALOG,
  POWERUP_SPECS,
  WORLD_THEMES,
} from '../game/rules';
import { fetchLeaderboardFromApi } from '../game/storage';
import type {
  CosmeticSlot,
  LeaderboardEntry,
  LeaderboardPeriod,
  PersonalRecords,
  PowerUpType,
} from '../game/types';
import { BouquetIcon, FlowerIcon, PowerUpIcon, YarnSpoolIcon } from './Icons';
import { MascotPortrait } from './MascotPortrait';
import { MascotWardrobePreview } from './MascotWardrobePreview';

export type ActiveModalType = 'leaderboard' | 'missions' | 'customize' | 'howto' | null;

interface FeatureModalsProps {
  activeModal: ActiveModalType;
  records: PersonalRecords;
  onClose: () => void;
  onClaimMission: (missionId: string) => void;
  onSelectCosmetic: (itemId: string) => void;
}

export function FeatureModals({
  activeModal,
  records,
  onClose,
  onClaimMission,
  onSelectCosmetic,
}: FeatureModalsProps) {
  useEffect(() => {
    if (!activeModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, onClose]);

  if (!activeModal) return null;

  const isCustomize = activeModal === 'customize';

  return (
    <div
      className={`fixed inset-0 z-[110] flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto ${
        isCustomize ? 'backdrop-blur-[2px]' : ''
      }`}
      style={{
        backgroundColor: isCustomize
          ? 'rgba(42, 22, 26, 0.36)'
          : 'rgba(42, 22, 26, 0.62)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label={
        activeModal === 'leaderboard'
          ? 'Knotsnco Leaderboard'
          : activeModal === 'missions'
            ? 'Missions and Achievements'
            : activeModal === 'customize'
              ? 'Mascot Customization'
              : 'How to Play'
      }
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${
          isCustomize ? 'max-w-4xl max-h-[92dvh]' : 'max-w-2xl max-h-[88vh]'
        } flex flex-col rounded-3xl bg-[#FFFEF8] border-2 border-[#811B2B] shadow-[0_10px_0_rgba(92,17,30,0.92)] overflow-hidden`}
      >
        {activeModal === 'leaderboard' && (
          <LeaderboardContent records={records} onClose={onClose} />
        )}
        {activeModal === 'missions' && (
          <MissionsContent
            records={records}
            onClaimMission={onClaimMission}
            onClose={onClose}
          />
        )}
        {activeModal === 'customize' && (
          <CustomizeContent
            records={records}
            onSelectCosmetic={onSelectCosmetic}
            onClose={onClose}
          />
        )}
        {activeModal === 'howto' && <HowToPlayContent onClose={onClose} />}
      </div>
    </div>
  );
}

function ModalHeader({
  title,
  subtitle,
  onClose,
  rightSlot,
}: {
  title: string;
  subtitle: string;
  onClose: () => void;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 bg-[#811B2B] border-b-2 border-[#F5D76E] shrink-0">
      <div>
        <h2 className="font-rounded text-xl sm:text-2xl font-extrabold text-[#FFF5CC]">
          {title}
        </h2>
        <p className="text-xs sm:text-sm text-[#FFF5CC]/85">{subtitle}</p>
      </div>
      <div className="flex items-center gap-3">
        {rightSlot}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="w-9 h-9 rounded-xl bg-[#FFF5CC] border-2 border-[#5C111E] text-[#811B2B] hover:bg-[#F5D76E] flex items-center justify-center shadow-[0_2px_0_#5C111E] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

function LeaderboardContent({
  records,
  onClose,
}: {
  records: PersonalRecords;
  onClose: () => void;
}) {
  const [period, setPeriod] = useState<LeaderboardPeriod>('alltime');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [storageMode, setStorageMode] = useState<'upstash-redis' | 'local-server' | 'local-browser'>('local-server');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchLeaderboardFromApi(period, records.playerId).then((res) => {
      if (cancelled) return;
      setEntries(res.entries);
      setStorageMode(res.storageMode);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [period, records.playerId]);

  const periods: { id: LeaderboardPeriod; label: string }[] = [
    { id: 'daily', label: 'Daily' },
    { id: 'weekly', label: 'Weekly' },
    { id: 'alltime', label: 'All-Time' },
  ];

  return (
    <>
      <ModalHeader
        title="Knotsnco Leaderboard"
        subtitle="Top 10 validated Bloom Run scores"
        onClose={onClose}
      />
      <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl bg-[#FFF5CC] border-2 border-[#811B2B]/20 px-3 py-2.5 text-center">
            <div className="text-[11px] font-bold text-[#5C111E]">Your Best</div>
            <div className="font-mono-num text-base sm:text-lg font-extrabold text-[#811B2B]">
              {records.personalBest.toLocaleString()}
            </div>
          </div>
          <div className="rounded-2xl bg-[#D9EEF5] border-2 border-[#2C6B82]/25 px-3 py-2.5 text-center">
            <div className="text-[11px] font-bold text-[#1F566B]">Best Distance</div>
            <div className="font-mono-num text-base sm:text-lg font-extrabold text-[#2A161A]">
              {records.highestDistance}m
            </div>
          </div>
          <div className="rounded-2xl bg-[#F8D9D8] border-2 border-[#811B2B]/20 px-3 py-2.5 text-center">
            <div className="text-[11px] font-bold text-[#5C111E]">Total Runs</div>
            <div className="font-mono-num text-base sm:text-lg font-extrabold text-[#2A161A]">
              {records.totalGamesPlayed}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#FFF5CC] border-2 border-[#811B2B]/20">
            {periods.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-rounded font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  period === p.id
                    ? 'bg-[#811B2B] text-[#FFF5CC] shadow-sm'
                    : 'text-[#5C111E] hover:text-[#2A161A]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-[#6C4D53]">Loading rankings...</div>
        ) : entries.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#6C4D53] rounded-2xl bg-[#FFF5CC]/40 border border-[#811B2B]/15">
            No runs posted in this window yet. Finish a run to claim #1!
          </div>
        ) : (
          <div className="space-y-2">
            {entries.map((entry, idx) => {
              const rank = idx + 1;
              const isTop3 = rank <= 3;
              return (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border ${
                    entry.isCurrentPlayer
                      ? 'bg-[#FFF5CC] border-[#811B2B]'
                      : isTop3
                        ? 'bg-[#F8D9D8]/35 border-[#811B2B]/20'
                        : 'bg-white border-[#811B2B]/10'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center font-mono-num font-bold text-sm shrink-0 ${
                        rank === 1
                          ? 'bg-[#F5D76E] text-[#2A161A]'
                          : rank === 2
                            ? 'bg-[#D9EEF5] text-[#2A161A]'
                            : rank === 3
                              ? 'bg-[#F8D9D8] text-[#811B2B]'
                              : 'bg-[#FFFEF8] text-[#6C4D53] border border-[#811B2B]/15'
                      }`}
                    >
                      {rank}
                    </div>
                    <div className="min-w-0">
                      <div className="font-rounded font-bold text-sm sm:text-base text-[#2A161A] truncate">
                        {entry.nickname}
                        {entry.isCurrentPlayer && (
                          <span className="ml-2 text-xs font-semibold text-[#811B2B]">(You)</span>
                        )}
                      </div>
                      <div className="text-xs text-[#6C4D53] flex items-center gap-2">
                        <span className="font-mono-num">{entry.distance}m</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">{entry.flowers} blooms</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">{entry.bouquets} bouquets</span>
                      </div>
                    </div>
                  </div>
                  <div className="font-mono-num text-base sm:text-lg font-bold text-[#811B2B] shrink-0">
                    {entry.score.toLocaleString()}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <p className="text-[11px] text-[#6C4D53] pt-1">
          {storageMode === 'upstash-redis'
            ? 'Global leaderboard synced via isolated Knotsnco Redis namespace.'
            : 'Scores are validated by the Knotsnco game server and stored locally on this instance (connect Upstash Redis env vars for multi-region global sync).'}
        </p>
      </div>
    </>
  );
}

function MissionsContent({
  records,
  onClaimMission,
  onClose,
}: {
  records: PersonalRecords;
  onClaimMission: (id: string) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'daily' | 'achievements' | 'stats'>('daily');

  return (
    <>
      <ModalHeader
        title="Missions & Achievements"
        subtitle="Earn bonus yarn spools to unlock mascot cosmetics"
        onClose={onClose}
        rightSlot={
          <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFFEF8] border border-[#811B2B]/20 text-xs font-bold text-[#2A161A] font-mono-num">
            <YarnSpoolIcon className="w-4 h-4" />
            {records.yarnBalance}
          </div>
        }
      />
      <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
        {/* Vibrant Summary Dashboard Strip */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl bg-[#C5E7D4] border-2 border-[#2D6E4E]/25 px-3 py-2 text-center">
            <div className="text-[11px] font-bold text-[#1F4F38]">Daily Done</div>
            <div className="font-mono-num text-base font-extrabold text-[#1F4F38]">
              {records.dailyMissions.filter((m) => m.claimed || m.progress >= m.target).length}/{records.dailyMissions.length}
            </div>
          </div>
          <div className="rounded-2xl bg-[#FFF5CC] border-2 border-[#811B2B]/20 px-3 py-2 text-center">
            <div className="text-[11px] font-bold text-[#5C111E]">Badges</div>
            <div className="font-mono-num text-base font-extrabold text-[#811B2B]">
              {records.unlockedAchievements.length}/{ACHIEVEMENTS.length}
            </div>
          </div>
          <div className="rounded-2xl bg-[#F8D9D8] border-2 border-[#811B2B]/20 px-3 py-2 text-center">
            <div className="text-[11px] font-bold text-[#5C111E]">Yarn Bank</div>
            <div className="font-mono-num text-base font-extrabold text-[#2A161A]">
              {records.yarnBalance}
            </div>
          </div>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#FFF5CC] border-2 border-[#811B2B]/20">
          {[
            { id: 'daily' as const, label: 'Daily Missions' },
            { id: 'achievements' as const, label: 'Achievements' },
            { id: 'stats' as const, label: 'Career Stats' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-rounded font-bold transition-colors cursor-pointer whitespace-nowrap ${
                tab === t.id
                  ? 'bg-[#811B2B] text-[#FFF5CC]'
                  : 'text-[#5C111E] hover:text-[#2A161A]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'daily' && (
          <div className="space-y-3">
            {records.dailyMissions.map((m) => {
              const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
              const canClaim = !m.claimed && m.progress >= m.target;
              return (
                <div
                  key={m.id}
                  className="rounded-2xl bg-white border border-[#811B2B]/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-rounded font-bold text-sm sm:text-base text-[#2A161A]">
                        {m.title}
                      </span>
                      <span className="font-mono-num text-xs font-bold text-[#6C4D53]">
                        {m.progress} / {m.target}
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full rounded-full bg-[#F8D9D8] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#811B2B] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canClaim}
                    onClick={() => onClaimMission(m.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-rounded font-bold whitespace-nowrap shrink-0 transition-colors ${
                      m.claimed
                        ? 'bg-[#C5E7D4] text-[#2A161A] cursor-default'
                        : canClaim
                          ? 'bg-[#811B2B] hover:bg-[#5C111E] text-[#FFF5CC] cursor-pointer'
                          : 'bg-[#FFF5CC]/60 text-[#6C4D53] cursor-not-allowed'
                    }`}
                  >
                    {m.claimed ? 'Claimed' : `+${m.rewardYarn} Yarn`}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'achievements' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ACHIEVEMENTS.map((ach) => {
              const unlocked = records.unlockedAchievements.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`rounded-2xl p-4 border ${
                    unlocked
                      ? 'bg-[#C5E7D4]/45 border-[#5DA176]/40'
                      : 'bg-white border-[#811B2B]/15'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Award
                        className={`w-5 h-5 shrink-0 ${
                          unlocked ? 'text-[#811B2B]' : 'text-[#6C4D53]/60'
                        }`}
                      />
                      <h3 className="font-rounded font-bold text-sm text-[#2A161A]">{ach.title}</h3>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-[#811B2B] whitespace-nowrap">
                      +{ach.rewardYarn} Yarn
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#6C4D53]">{ach.description}</p>
                  <div className="mt-2 text-[11px] font-semibold text-[#2A161A]">
                    {unlocked ? 'Completed' : 'In progress'}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'stats' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Personal Best', value: records.personalBest.toLocaleString() },
              { label: 'Best Distance', value: `${records.highestDistance}m` },
              { label: 'Best Flowers', value: String(records.highestFlowerCount) },
              { label: 'Games Played', value: String(records.totalGamesPlayed) },
              { label: 'Total Blooms', value: records.totalFlowersCollected.toLocaleString() },
              { label: 'Total Bouquets', value: records.totalBouquetsCollected.toLocaleString() },
              { label: 'Total Yarn', value: records.totalYarnCollected.toLocaleString() },
              { label: 'Best Clean Run', value: `${records.bestCleanDistance}m` },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl bg-white border border-[#811B2B]/15 p-3.5 text-center"
              >
                <div className="text-xs text-[#6C4D53]">{stat.label}</div>
                <div className="font-mono-num text-lg font-bold text-[#811B2B] mt-1">
                  {stat.value}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function CustomizeContent({
  records,
  onSelectCosmetic,
  onClose,
}: {
  records: PersonalRecords;
  onSelectCosmetic: (itemId: string) => void;
  onClose: () => void;
}) {
  const [activeSlot, setActiveSlot] = useState<CosmeticSlot>('outfit');

  const slots: { id: CosmeticSlot; label: string }[] = [
    { id: 'outfit', label: 'Outfits' },
    { id: 'shoes', label: 'Shoes' },
    { id: 'backpack', label: 'Bags' },
    { id: 'headwear', label: 'Headwear' },
    { id: 'accessory', label: 'Ribbons' },
    { id: 'trail', label: 'Trails' },
  ];

  const items = COSMETIC_CATALOG.filter((c) => c.slot === activeSlot);

  return (
    <>
      <ModalHeader
        title="Mascot Wardrobe"
        subtitle="Preview outfits live on your 3D mascot before equipping"
        onClose={onClose}
        rightSlot={
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFFEF8] border border-[#811B2B]/25 text-xs font-bold text-[#2A161A] font-mono-num">
            <YarnSpoolIcon className="w-4 h-4" />
            <span>{records.yarnBalance} Yarn</span>
          </div>
        }
      />

      {/* Responsive Split Layout: Mobile pinned top preview + lower scroll; Desktop 2-panel side-by-side */}
      <div
        data-testid="wardrobe-split-layout"
        className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[minmax(300px,360px)_1fr] overflow-hidden"
      >
        {/* LIVE 3D MASCOT PREVIEW — always visible on both mobile and desktop */}
        <div className="shrink-0 p-3 pb-2 sm:p-4 lg:p-5 lg:border-r-2 lg:border-[#811B2B]/12 bg-[#FAF4E8]/60 flex flex-col gap-2">
          <MascotWardrobePreview
            equipped={records.equippedCosmetics}
            className="w-full h-[190px] sm:h-[220px] lg:h-[340px]"
          />

          {/* Compact currently equipped chips on desktop */}
          <div className="hidden lg:flex flex-wrap gap-1.5 pt-1">
            {slots.map((slot) => {
              const equippedItem = COSMETIC_CATALOG.find(
                (c) => c.id === records.equippedCosmetics[slot.id]
              );
              if (!equippedItem) return null;
              return (
                <span
                  key={slot.id}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#811B2B]/15 text-[10px] font-semibold text-[#5C111E]"
                >
                  <span
                    className="w-2 h-2 rounded-full border border-black/15"
                    style={{ backgroundColor: equippedItem.swatch }}
                  />
                  <span className="truncate max-w-[115px]">{equippedItem.name}</span>
                </span>
              );
            })}
          </div>
        </div>

        {/* CUSTOMISATION CONTROLS — scrollable category tabs & item cards */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 space-y-3.5">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1.5 rounded-2xl bg-[#FFF5CC] border-2 border-[#811B2B]/20 lg:flex-wrap">
            {slots.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveSlot(s.id)}
                className={`px-3 sm:px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-rounded font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeSlot === s.id
                    ? 'bg-[#811B2B] text-[#FFF5CC] shadow-sm'
                    : 'text-[#5C111E] hover:bg-[#F5D76E]/50 hover:text-[#2A161A]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            {items.map((item) => {
              const unlocked = records.unlockedCosmetics.includes(item.id);
              const equipped = records.equippedCosmetics[item.slot] === item.id;
              const canAfford = records.yarnBalance >= item.cost;

              return (
                <div
                  key={item.id}
                  onClick={() => {
                    if (unlocked || canAfford) onSelectCosmetic(item.id);
                  }}
                  className={`rounded-2xl p-3 sm:p-3.5 border-2 flex items-center justify-between gap-2.5 transition-colors ${
                    equipped
                      ? 'bg-[#FFF5CC]/85 border-[#811B2B]'
                      : unlocked || canAfford
                        ? 'bg-white border-[#811B2B]/15 hover:border-[#811B2B]/45 cursor-pointer'
                        : 'bg-white/80 border-[#811B2B]/12'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl border-2 border-[#2A161A]/20 shrink-0 flex items-center justify-center shadow-inner"
                      style={{ backgroundColor: item.swatch }}
                    >
                      <Palette
                        className="w-4 h-4"
                        style={{ color: item.swatch === '#811B2B' ? '#FFF5CC' : '#811B2B' }}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="font-rounded font-bold text-xs sm:text-sm text-[#2A161A] truncate">
                        {item.name}
                      </div>
                      <p className="text-[11px] text-[#6C4D53] line-clamp-2 leading-snug">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectCosmetic(item.id);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-rounded font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1 transition-colors ${
                      equipped
                        ? 'bg-[#C5E7D4] text-[#1F4F38] cursor-default'
                        : unlocked
                          ? 'bg-[#811B2B] hover:bg-[#5C111E] text-[#FFF5CC] cursor-pointer'
                          : canAfford
                            ? 'bg-[#F5D76E] hover:bg-[#eac44b] text-[#2A161A] cursor-pointer'
                            : 'bg-[#F8D9D8]/50 text-[#6C4D53] cursor-not-allowed'
                    }`}
                  >
                    {equipped ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Equipped
                      </>
                    ) : unlocked ? (
                      'Equip'
                    ) : (
                      <>
                        {!canAfford && <Lock className="w-3 h-3" />}
                        {item.cost} Yarn
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          <p className="text-[11px] text-[#6C4D53] pt-1">
            All cosmetics are purely decorative and earned exclusively through gameplay — never sold for real money.
          </p>
        </div>
      </div>
    </>
  );
}

function HowToPlayContent({ onClose }: { onClose: () => void }) {
  const powerUps: PowerUpType[] = [
    'yarn_shield',
    'flower_magnet',
    'golden_needle',
    'double_bloom',
    'bouquet_frenzy',
  ];

  return (
    <>
      <ModalHeader
        title="How to Play Knotty Dash"
        subtitle="Guide the Knotsnco mascot through four handmade crochet worlds"
        onClose={onClose}
      />
      <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
        {/* Mascot Spotlight featuring original official brand sketches */}
        <div className="rounded-2xl bg-[#FFF5CC]/65 border border-[#811B2B]/15 p-4 flex flex-col sm:flex-row items-center gap-4">
          <div className="w-28 h-28 rounded-2xl bg-[#FAF6F1] border border-[#811B2B]/15 p-1.5 shrink-0 flex items-center justify-center overflow-hidden">
            <MascotPortrait
              view="front"
              alt="Official Knotsnco mascot holding crochet daisy flower"
              className="w-full h-full"
            />
          </div>
          <div className="text-sm text-[#2A161A] space-y-1.5">
            <div className="font-rounded font-bold text-base text-[#811B2B]">
              Controls (Desktop & Mobile)
            </div>
            <p className="text-xs sm:text-sm text-[#6C4D53]">
              <strong>Desktop:</strong> Arrow Keys or A/D to switch lanes, Up/Space to Jump over baskets &amp; boxes, Down/S to Slide under ribbon barriers &amp; yarn rolls, Esc to Pause.
            </p>
            <p className="text-xs sm:text-sm text-[#6C4D53]">
              <strong>Mobile:</strong> Swipe Left, Right, Up, or Down anywhere — or tap the gamepad button on screen for touch buttons.
            </p>
          </div>
        </div>

        {/* Scoring Guide */}
        <div>
          <h3 className="font-rounded font-bold text-base text-[#811B2B] mb-2">
            Collectibles & Scoring
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="rounded-xl bg-white border border-[#811B2B]/15 p-3">
              <div className="flex items-center gap-1.5 font-bold text-[#2A161A]">
                <FlowerIcon className="w-4 h-4" /> Crochet Flower
              </div>
              <div className="font-mono-num text-[#811B2B] font-bold mt-1">+10 pts</div>
            </div>
            <div className="rounded-xl bg-white border border-[#811B2B]/15 p-3">
              <div className="flex items-center gap-1.5 font-bold text-[#2A161A]">
                <BouquetIcon className="w-4 h-4" /> Bouquets
              </div>
              <div className="font-mono-num text-[#811B2B] font-bold mt-1">+50 to +100 pts</div>
            </div>
            <div className="rounded-xl bg-white border border-[#811B2B]/15 p-3">
              <div className="flex items-center gap-1.5 font-bold text-[#2A161A]">
                <YarnSpoolIcon className="w-4 h-4" /> Yarn Spool
              </div>
              <div className="font-mono-num text-[#811B2B] font-bold mt-1">+5 pts + Currency</div>
            </div>
            <div className="rounded-xl bg-white border border-[#811B2B]/15 p-3">
              <div className="flex items-center gap-1.5 font-bold text-[#2A161A]">
                <Trophy className="w-4 h-4 text-[#D99B1E]" /> Golden Bloom
              </div>
              <div className="font-mono-num text-[#811B2B] font-bold mt-1">+150 pts</div>
            </div>
          </div>
        </div>

        {/* Power-Ups */}
        <div>
          <h3 className="font-rounded font-bold text-base text-[#811B2B] mb-2">Power-Ups</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {powerUps.map((p) => {
              const spec = POWERUP_SPECS[p];
              return (
                <div
                  key={p}
                  className="flex items-start gap-2.5 rounded-xl bg-white border border-[#811B2B]/15 p-3"
                >
                  <PowerUpIcon type={p} className="w-6 h-6 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-rounded font-bold text-xs sm:text-sm text-[#2A161A]">
                      {spec.name}
                    </div>
                    <p className="text-xs text-[#6C4D53]">{spec.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 4 Worlds */}
        <div>
          <h3 className="font-rounded font-bold text-base text-[#811B2B] mb-2">
            Four Connected Crochet Worlds
          </h3>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            {WORLD_THEMES.map((w) => (
              <div
                key={w.id}
                className="rounded-2xl overflow-hidden bg-white border-2 border-[#811B2B]/20"
              >
                <div className="h-2.5 w-full" style={{ backgroundColor: w.skyColor }} />
                <div className="p-2.5">
                  <div className="font-rounded font-bold text-[#2A161A]">
                    {w.id + 1}. {w.name}
                  </div>
                  <div className="text-[#6C4D53] mt-0.5">{w.subtitle}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
