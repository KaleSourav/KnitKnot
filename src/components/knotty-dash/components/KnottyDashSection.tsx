import { useCallback, useEffect, useRef, useState } from 'react';
import { FeatureModals, type ActiveModalType } from './FeatureModals';
import { TitleOverlay } from './GameOverlays';
import { KnottyAudioEngine } from '../game/audio';
import { KnottyRunnerEngine } from '../game/runnerEngine';
import {
  claimDailyMission,
  loadAudioSettings,
  loadPersonalRecords,
  saveAudioSettings,
  savePersonalRecords,
  unlockOrEquipCosmetic,
} from '../game/storage';
import { sanitizeNickname } from '../game/scoreValidation';
import type { AudioSettings, PersonalRecords } from '../game/types';

interface KnottyDashSectionProps {
  onEnterGame: (autoStart?: boolean) => void;
}

/**
 * Landing showcase section embedding the exact Knotty Dash front screen
 * (interactive 3D crochet meadow, animated mascot preview, dashboard tiles,
 * Customize / Missions / Leaderboard / How-to-Play modals, and Play Now CTA).
 */
export function KnottyDashSection({ onEnterGame }: KnottyDashSectionProps) {
  const [records, setRecords] = useState<PersonalRecords>(() => loadPersonalRecords());
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() =>
    loadAudioSettings()
  );
  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);

  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<KnottyRunnerEngine | null>(null);
  const audioRef = useRef<KnottyAudioEngine | null>(null);
  const audioSettingsRef = useRef<AudioSettings>(audioSettings);

  useEffect(() => {
    audioSettingsRef.current = audioSettings;
  }, [audioSettings]);

  // Refresh saved Best / Yarn / Missions counters when returning from a full game session
  useEffect(() => {
    const syncRecords = () => setRecords(loadPersonalRecords());
    window.addEventListener('focus', syncRecords);
    window.addEventListener('storage', syncRecords);
    return () => {
      window.removeEventListener('focus', syncRecords);
      window.removeEventListener('storage', syncRecords);
    };
  }, []);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const audio = new KnottyAudioEngine(audioSettingsRef.current);
    audioRef.current = audio;

    const engine = new KnottyRunnerEngine(
      mountEl,
      audio,
      loadPersonalRecords().equippedCosmetics,
      {
        onHudUpdate: () => {},
        onPhaseChange: () => {},
        onToggleMuteShortcut: () => {},
        onGameOver: () => {},
      },
      { embeddedShowcase: true }
    );
    engineRef.current = engine;

    // Pause background RAF when scrolled off-screen to keep storefront scrolling fast
    let observer: IntersectionObserver | null = null;
    if (sectionRef.current && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        ([entry]) => {
          engine.setRenderPaused(!entry.isIntersecting);
        },
        { rootMargin: '180px 0px' }
      );
      observer.observe(sectionRef.current);
    }

    return () => {
      observer?.disconnect();
      engine.dispose();
      audio.dispose();
      engineRef.current = null;
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.applyCosmetics(records.equippedCosmetics);
  }, [records.equippedCosmetics]);

  const handleToggleMute = useCallback(() => {
    audioRef.current?.unlock();
    const curr = audioSettingsRef.current;
    const currentlyMuted = !curr.musicEnabled && !curr.sfxEnabled;
    const next: AudioSettings = {
      ...curr,
      musicEnabled: currentlyMuted,
      sfxEnabled: currentlyMuted,
    };
    setAudioSettings(next);
    saveAudioSettings(next);
    audioRef.current?.updateSettings(next);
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

  const isMuted = !audioSettings.musicEnabled && !audioSettings.sfxEnabled;

  return (
    <section
      ref={sectionRef}
      aria-label="Knotty Dash – The Bloom Run"
      className="knotty-dash-scope relative w-full h-[780px] sm:h-[740px] lg:h-[780px] overflow-hidden bg-[#D9EEF5] border-y border-[#811B2B]/15"
    >
      {/* Live 3D Crochet Meadow + Mascot Title Scene */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 z-0 w-full h-full"
        aria-label="Knotty Dash 3D endless runner preview"
      />

      {/* Exact Front Screen Dashboard Overlay */}
      <TitleOverlay
        records={records}
        isMuted={isMuted}
        embedded
        onSavePlayerName={handleSavePlayerName}
        onStart={() => {
          audioRef.current?.unlock();
          const confirmed = Boolean(
            records.playerNameConfirmed ||
              (records.nickname && records.nickname !== 'Crochet Runner')
          );
          onEnterGame(confirmed);
        }}
        onOpenMissions={() => setActiveModal('missions')}
        onOpenLeaderboard={() => setActiveModal('leaderboard')}
        onOpenCustomize={() => setActiveModal('customize')}
        onOpenHowToPlay={() => setActiveModal('howto')}
        onToggleMute={handleToggleMute}
        onBackToKnotsnco={() => onEnterGame(false)}
      />

      {/* Wardrobe, Missions, Leaderboard & How-to-Play Modals */}
      <FeatureModals
        activeModal={activeModal}
        records={records}
        onClose={() => setActiveModal(null)}
        onClaimMission={handleClaimMission}
        onSelectCosmetic={handleSelectCosmetic}
      />
    </section>
  );
}
