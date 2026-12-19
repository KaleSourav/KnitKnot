import { useCallback, useEffect, useRef, useState } from 'react';
import { FeatureModals, type ActiveModalType } from './FeatureModals';
import { GameHUD } from './GameHUD';
import { GameOverModal, PauseModal, TitleOverlay } from './GameOverlays';
import { KnottyAudioEngine } from '../game/audio';
import { applyRunToRecords, WORLD_THEMES } from '../game/rules';
import { KnottyRunnerEngine } from '../game/runnerEngine';
import { sanitizeNickname } from '../game/scoreValidation';
import {
  claimDailyMission,
  loadAudioSettings,
  loadPersonalRecords,
  saveAudioSettings,
  savePersonalRecords,
  submitScoreToApi,
  unlockOrEquipCosmetic,
} from '../game/storage';
import type {
  AchievementDef,
  AudioSettings,
  GamePhase,
  HudSnapshot,
  PersonalRecords,
  RunStats,
} from '../game/types';

interface KnottyDashPageProps {
  autoStart?: boolean;
  onBackHome: () => void;
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  score: 0,
  distance: 0,
  flowers: 0,
  bouquets: 0,
  yarn: 0,
  hearts: 0,
  multiplier: 1,
  speed: 14,
  worldId: 0,
  worldName: WORLD_THEMES[0].name,
  difficulty: 'Easy',
  activePowerUps: [],
  hasShield: false,
  isNightMode: false,
  bannerText: null,
  floatingEvent: null,
};

/**
 * Dedicated full-viewport Three.js experience for Knotty Dash – The Bloom Run.
 */
export function KnottyDashPage({
  autoStart = false,
  onBackHome,
}: KnottyDashPageProps) {
  const [records, setRecords] = useState<PersonalRecords>(() => loadPersonalRecords());
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() =>
    loadAudioSettings()
  );
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [phase, setPhase] = useState<GamePhase>('title');
  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const [lastRunStats, setLastRunStats] = useState<RunStats | null>(null);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [newAchievements, setNewAchievements] = useState<AchievementDef[]>([]);
  const [showTouchPad, setShowTouchPad] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.innerWidth < 768 ||
      window.matchMedia?.('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0
    );
  });

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<KnottyRunnerEngine | null>(null);
  const audioRef = useRef<KnottyAudioEngine | null>(null);
  const recordsRef = useRef<PersonalRecords>(records);
  const audioSettingsRef = useRef<AudioSettings>(audioSettings);

  useEffect(() => {
    recordsRef.current = records;
  }, [records]);

  useEffect(() => {
    audioSettingsRef.current = audioSettings;
  }, [audioSettings]);

  const handleUpdateAudio = useCallback((next: AudioSettings) => {
    setAudioSettings(next);
    saveAudioSettings(next);
    audioRef.current?.unlock();
    audioRef.current?.updateSettings(next);
  }, []);

  const handleToggleMute = useCallback(() => {
    audioRef.current?.unlock();
    const curr = audioSettingsRef.current;
    const currentlyMuted = !curr.musicEnabled && !curr.sfxEnabled;
    const next: AudioSettings = {
      ...curr,
      musicEnabled: currentlyMuted,
      sfxEnabled: currentlyMuted,
    };
    handleUpdateAudio(next);
  }, [handleUpdateAudio]);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const audio = new KnottyAudioEngine(audioSettingsRef.current);
    audioRef.current = audio;

    const engine = new KnottyRunnerEngine(
      mountEl,
      audio,
      recordsRef.current.equippedCosmetics,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onPhaseChange: (nextPhase) => setPhase(nextPhase),
        onToggleMuteShortcut: () => handleToggleMute(),
        onGameOver: (stats) => {
          setLastRunStats(stats);
          const result = applyRunToRecords(recordsRef.current, stats);
          savePersonalRecords(result.updated);
          setRecords(result.updated);
          setIsNewRecord(result.isNewRecord);
          setNewAchievements(result.newlyUnlockedAchievements);
          if (result.newlyUnlockedAchievements.length > 0) {
            audio.playAchievement();
          }
        },
      }
    );
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('night') === '1') {
      engine.setNightOverride(true);
    }
    const hasConfirmedName = Boolean(
      recordsRef.current.playerNameConfirmed ||
        (recordsRef.current.nickname && recordsRef.current.nickname !== 'Crochet Runner')
    );
    if ((autoStart || params.get('autostart') === '1') && hasConfirmedName) {
      engine.startRun();
    }

    return () => {
      engine.dispose();
      audio.dispose();
      engineRef.current = null;
      audioRef.current = null;
    };
  }, [autoStart, handleToggleMute]);

  useEffect(() => {
    engineRef.current?.applyCosmetics(records.equippedCosmetics);
  }, [records.equippedCosmetics]);

  const handleSavePlayerName = useCallback((rawName: string) => {
    const cleanName = sanitizeNickname(rawName).slice(0, 16);
    setRecords((prev) => {
      const next: PersonalRecords = {
        ...prev,
        nickname: cleanName,
        playerNameConfirmed: true,
      };
      savePersonalRecords(next);
      return next;
    });
  }, []);

  const handleStartGame = useCallback(() => {
    const hasConfirmedName = Boolean(
      recordsRef.current.playerNameConfirmed ||
        (recordsRef.current.nickname && recordsRef.current.nickname !== 'Crochet Runner')
    );
    if (!hasConfirmedName) {
      return;
    }
    audioRef.current?.unlock();
    setActiveModal(null);
    setNewAchievements([]);
    setIsNewRecord(false);
    engineRef.current?.startRun();
  }, []);

  const handleClaimMission = useCallback((missionId: string) => {
    setRecords((prev) => {
      const updated = claimDailyMission(prev, missionId);
      if (updated !== prev) {
        audioRef.current?.unlock();
        audioRef.current?.playAchievement();
      }
      return updated;
    });
  }, []);

  const handleSelectCosmetic = useCallback((itemId: string) => {
    setRecords((prev) => {
      const { updated, status } = unlockOrEquipCosmetic(prev, itemId);
      if (status === 'unlocked_and_equipped') {
        audioRef.current?.unlock();
        audioRef.current?.playBouquetPickup();
      } else if (status === 'equipped') {
        audioRef.current?.unlock();
        audioRef.current?.playYarnPickup();
      }
      return updated;
    });
  }, []);

  const handleSubmitScore = useCallback(
    async (rawNickname: string) => {
      if (!lastRunStats) return { ok: false, error: 'No finished run to submit.' };
      const cleanName = sanitizeNickname(rawNickname);
      setRecords((prev) => {
        const next = { ...prev, nickname: cleanName };
        savePersonalRecords(next);
        return next;
      });
      return submitScoreToApi({
        playerId: recordsRef.current.playerId,
        nickname: cleanName,
        score: lastRunStats.score,
        distance: lastRunStats.distance,
        flowers: lastRunStats.flowers,
        bouquets: lastRunStats.bouquets,
        rareBouquets: lastRunStats.rareBouquets,
        goldenFlowers: lastRunStats.goldenFlowers,
        hearts: lastRunStats.hearts,
        yarn: lastRunStats.yarn,
        nearMisses: lastRunStats.nearMisses,
        durationSec: lastRunStats.durationSec,
      });
    },
    [lastRunStats]
  );

  const isMuted = !audioSettings.musicEnabled && !audioSettings.sfxEnabled;

  return (
    <main className="knotty-dash-scope knotty-dash-fullscreen relative w-full h-dvh overflow-hidden bg-[#D9EEF5]">
      <div
        ref={canvasMountRef}
        className="fixed inset-0 z-0 w-full h-dvh touch-none"
        aria-label="Knotty Dash 3D endless runner viewport"
      />

      {phase === 'title' && (
        <TitleOverlay
          records={records}
          isMuted={isMuted}
          onStart={handleStartGame}
          onSavePlayerName={handleSavePlayerName}
          onOpenMissions={() => setActiveModal('missions')}
          onOpenLeaderboard={() => setActiveModal('leaderboard')}
          onOpenCustomize={() => setActiveModal('customize')}
          onOpenHowToPlay={() => setActiveModal('howto')}
          onToggleMute={handleToggleMute}
          onBackToKnotsnco={onBackHome}
        />
      )}

      <GameHUD
        hud={hud}
        isMuted={isMuted}
        showTouchPad={showTouchPad}
        onToggleTouchPad={() => setShowTouchPad((v) => !v)}
        onPause={() => engineRef.current?.pause()}
        onToggleMute={handleToggleMute}
        onMoveLeft={() => engineRef.current?.moveLeft()}
        onMoveRight={() => engineRef.current?.moveRight()}
        onJump={() => engineRef.current?.jump()}
        onSlide={() => engineRef.current?.slide()}
      />

      <PauseModal
        phase={phase}
        audioSettings={audioSettings}
        onUpdateAudio={handleUpdateAudio}
        onResume={() => engineRef.current?.resume()}
        onRestart={handleStartGame}
        onExitHome={() => engineRef.current?.returnToTitle()}
      />

      <GameOverModal
        phase={phase}
        runStats={lastRunStats}
        personalBest={records.personalBest}
        isNewRecord={isNewRecord}
        newlyUnlockedAchievements={newAchievements}
        initialNickname={records.nickname}
        onSubmitScore={handleSubmitScore}
        onPlayAgain={handleStartGame}
        onOpenLeaderboard={() => setActiveModal('leaderboard')}
        onReturnHome={() => engineRef.current?.returnToTitle()}
      />

      <FeatureModals
        activeModal={activeModal}
        records={records}
        onClose={() => setActiveModal(null)}
        onClaimMission={handleClaimMission}
        onSelectCosmetic={handleSelectCosmetic}
      />
    </main>
  );
}
