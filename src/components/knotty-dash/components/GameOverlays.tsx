import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Edit3,
  HelpCircle,
  Home,
  Maximize2,
  Palette,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { sanitizeNickname } from '../game/scoreValidation';
import type { AchievementDef, AudioSettings, GamePhase, PersonalRecords, RunStats } from '../game/types';
import { BouquetIcon, FlowerIcon, KnottyDashEmblem, YarnSpoolIcon } from './Icons';
import { MascotPortrait } from './MascotPortrait';

interface TitleOverlayProps {
  records: PersonalRecords;
  isMuted: boolean;
  embedded?: boolean;
  topActionLabel?: string;
  onStart: () => void;
  onSavePlayerName?: (name: string) => void;
  onOpenMissions: () => void;
  onOpenLeaderboard: () => void;
  onOpenCustomize: () => void;
  onOpenHowToPlay: () => void;
  onToggleMute: () => void;
  onBackToKnotsnco: () => void;
}

export function TitleOverlay({
  records,
  isMuted,
  embedded = false,
  topActionLabel,
  onStart,
  onSavePlayerName,
  onOpenMissions,
  onOpenLeaderboard,
  onOpenCustomize,
  onOpenHowToPlay,
  onToggleMute,
  onBackToKnotsnco,
}: TitleOverlayProps) {
  const hasSavedName = Boolean(
    records.playerNameConfirmed ||
      (records.nickname && records.nickname !== 'Crochet Runner')
  );
  const [step, setStep] = useState<'intro' | 'name' | 'menu'>(() =>
    hasSavedName ? 'menu' : 'intro'
  );
  const [nameInput, setNameInput] = useState<string>(
    hasSavedName ? records.nickname : ''
  );
  const [nameError, setNameError] = useState<string | null>(null);

  const completedMissions = records.dailyMissions.filter(
    (m) => m.claimed || m.progress >= m.target,
  ).length;
  const claimableMissions = records.dailyMissions.filter(
    (m) => !m.claimed && m.progress >= m.target,
  ).length;

  const handleConfirmName = (e: FormEvent) => {
    e.preventDefault();
    const raw = nameInput.trim();
    if (raw.length < 2) {
      setNameError('Please enter at least 2 characters for your name.');
      return;
    }
    if (raw.length > 16) {
      setNameError('Keep your name under 16 characters.');
      return;
    }
    const clean = sanitizeNickname(raw).slice(0, 16);
    if (!clean || clean === 'Crochet Runner' && raw.toLowerCase() !== 'crochet runner') {
      setNameError('Please use letters or numbers for your name.');
      return;
    }
    setNameError(null);
    onSavePlayerName?.(clean);
    setNameInput(clean);
    setStep('menu');
  };

  const handlePlayClick = () => {
    if (!hasSavedName) {
      setStep('name');
      return;
    }
    onStart();
  };

  return (
    <div
      className={`${embedded ? 'absolute' : 'fixed'} inset-0 z-20 pointer-events-none flex flex-col justify-between pt-[max(0.875rem,env(safe-area-inset-top))] pb-[max(0.875rem,env(safe-area-inset-bottom))] pl-[max(0.875rem,env(safe-area-inset-left))] pr-[max(0.875rem,env(safe-area-inset-right))] sm:p-6`}
    >
      {/* Top Safe Bar: Action Pill + Sound Toggle */}
      <div className="flex items-center justify-between gap-4 pointer-events-auto">
        <button
          type="button"
          onClick={onBackToKnotsnco}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-sm font-rounded font-bold text-[#811B2B] bg-[#FFFEF8] border-2 border-[#811B2B] hover:bg-[#FFF5CC] active:translate-y-0.5 transition-all shadow-[0_3px_0_rgba(129,27,43,0.88)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {embedded ? <Maximize2 className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          <span>{topActionLabel ?? (embedded ? 'Open Arcade' : 'Back to Knotsnco')}</span>
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={isMuted ? 'Unmute game audio' : 'Mute game audio'}
          className="w-11 h-11 rounded-2xl flex items-center justify-center bg-[#FFFEF8] border-2 border-[#811B2B] text-[#811B2B] hover:bg-[#FFF5CC] active:translate-y-0.5 transition-all shadow-[0_3px_0_rgba(129,27,43,0.88)] cursor-pointer"
        >
          {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>
      </div>

      {/* Steady, Vibrant Knotsnco Game Dashboard Panel */}
      <div className="mt-auto mb-1.5 sm:my-auto max-w-[408px] w-full pointer-events-auto">
        <div className="rounded-3xl bg-[#FFFEF8] border-2 border-[#811B2B] shadow-[0_8px_0_rgba(129,27,43,0.92)] overflow-hidden">
          {/* Vibrant Stitched Header Band */}
          <div className="bg-[#FFF5CC] px-4 pt-3.5 pb-3 border-b-2 border-[#811B2B]/20 text-center">
            <KnottyDashEmblem className="w-full max-w-[290px] sm:max-w-[340px] mx-auto" />
            <p className="font-rounded text-xs sm:text-sm font-bold text-[#5C111E] tracking-wide mt-0.5">
              Run wild. Gather blooms. Make it yours.
            </p>
          </div>

          {step === 'intro' && (
            <div className="p-4 sm:p-5 space-y-3.5 text-center" data-testid="knotty-dash-intro-screen">
              <div className="mx-auto w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-[#FAF4E8] border-2 border-[#811B2B]/15 p-1.5 flex items-center justify-center shadow-inner">
                <MascotPortrait
                  view="front"
                  alt="Knotty Dash Mascot"
                  className="w-full h-full"
                />
              </div>

              <div className="space-y-1">
                <h2 className="font-rounded font-extrabold text-lg sm:text-xl text-[#811B2B]">
                  Welcome to The Bloom Run
                </h2>
                <p className="text-xs sm:text-sm text-[#5C111E]/85 leading-relaxed">
                  Jump, slide, and dash through four handmade crochet worlds to gather blooms, yarn spools &amp; rare bouquets!
                </p>
              </div>

              {records.personalBest > 0 && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF5CC] border border-[#811B2B]/20 text-xs font-bold text-[#641623]">
                  <Trophy className="w-3.5 h-3.5 text-[#811B2B]" />
                  <span>Highest Score: {records.personalBest.toLocaleString()}</span>
                </div>
              )}

              <button
                type="button"
                data-testid="knotty-dash-intro-continue"
                onClick={() => setStep('name')}
                className="w-full py-3 sm:py-3.5 rounded-2xl bg-[#811B2B] hover:bg-[#5C111E] active:translate-y-0.5 text-[#FFF5CC] font-rounded font-extrabold text-base sm:text-lg tracking-wide border-2 border-[#5C111E] shadow-[0_4px_0_#5C111E] transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Continue</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          )}

          {step === 'name' && (
            <form
              onSubmit={handleConfirmName}
              className="p-4 sm:p-5 space-y-3.5"
              data-testid="knotty-dash-name-screen"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <h2 className="font-rounded font-extrabold text-lg sm:text-xl text-[#811B2B]">
                    Who&apos;s running today?
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5C111E]/80">
                    Enter your name and let&apos;s collect some blooms!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(hasSavedName ? 'menu' : 'intro')}
                  aria-label="Back"
                  className="p-1.5 rounded-xl bg-[#FFF5CC] text-[#641623] hover:bg-[#F5D76E] border border-[#811B2B]/20 cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="relative">
                  <User className="w-4 h-4 text-[#811B2B]/65 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => {
                      setNameInput(e.target.value.slice(0, 16));
                      if (nameError) setNameError(null);
                    }}
                    placeholder="Your name..."
                    maxLength={16}
                    autoFocus
                    aria-label="Player name"
                    className="w-full pl-10 pr-14 py-3 rounded-2xl bg-white border-2 border-[#811B2B]/30 focus:border-[#811B2B] focus:outline-none text-sm sm:text-base font-rounded font-bold text-[#2A161A] placeholder:text-[#6C4D53]/60"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-mono-num font-bold text-[#6C4D53]/70">
                    {nameInput.trim().length}/16
                  </span>
                </div>
                {nameError && (
                  <p className="text-xs font-semibold text-rose-700 px-1">{nameError}</p>
                )}
              </div>

              <button
                type="submit"
                data-testid="knotty-dash-name-continue"
                className="w-full py-3 sm:py-3.5 rounded-2xl bg-[#811B2B] hover:bg-[#5C111E] active:translate-y-0.5 text-[#FFF5CC] font-rounded font-extrabold text-base sm:text-lg tracking-wide border-2 border-[#5C111E] shadow-[0_4px_0_#5C111E] transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Continue</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </form>
          )}

          {step === 'menu' && (
          <div className="p-3.5 sm:p-4 space-y-3" data-testid="knotty-dash-menu-screen">
            {/* Active Player Badge + Change Name option */}
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#DEEEF5]/75 border border-[#811B2B]/15 text-xs">
              <span className="inline-flex items-center gap-1.5 font-rounded font-bold text-[#2A161A] truncate">
                <User className="w-3.5 h-3.5 text-[#811B2B] shrink-0" />
                <span className="truncate">Player: {records.nickname}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setNameInput(records.nickname === 'Crochet Runner' ? '' : records.nickname);
                  setNameError(null);
                  setStep('name');
                }}
                className="inline-flex items-center gap-1 font-bold text-[#811B2B] hover:underline shrink-0 cursor-pointer"
              >
                <Edit3 className="w-3 h-3" />
                <span>Change</span>
              </button>
            </div>

            {/* Steady 3-Tile Vibrant Player Dashboard */}
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-[#FFF5CC] border-2 border-[#811B2B]/20 px-2 py-2 text-center">
                <div className="inline-flex items-center justify-center gap-1 text-[11px] font-bold text-[#5C111E]">
                  <Trophy className="w-3.5 h-3.5 text-[#811B2B]" />
                  <span>Best</span>
                </div>
                <div className="font-mono-num text-base sm:text-lg font-extrabold text-[#811B2B] leading-tight mt-0.5">
                  {records.personalBest.toLocaleString()}
                </div>
              </div>

              <div className="rounded-2xl bg-[#F8D9D8] border-2 border-[#811B2B]/20 px-2 py-2 text-center">
                <div className="inline-flex items-center justify-center gap-1 text-[11px] font-bold text-[#5C111E]">
                  <YarnSpoolIcon className="w-3.5 h-3.5" />
                  <span>Yarn</span>
                </div>
                <div className="font-mono-num text-base sm:text-lg font-extrabold text-[#2A161A] leading-tight mt-0.5">
                  {records.yarnBalance.toLocaleString()}
                </div>
              </div>

              <div className="rounded-2xl bg-[#C5E7D4] border-2 border-[#2D6E4E]/25 px-2 py-2 text-center">
                <div className="inline-flex items-center justify-center gap-1 text-[11px] font-bold text-[#1F4F38]">
                  <Award className="w-3.5 h-3.5 text-[#1F4F38]" />
                  <span>Missions</span>
                </div>
                <div className="font-mono-num text-base sm:text-lg font-extrabold text-[#1F4F38] leading-tight mt-0.5">
                  {claimableMissions > 0
                    ? `${claimableMissions} Ready`
                    : `${completedMissions}/${records.dailyMissions.length}`}
                </div>
              </div>
            </div>

            {/* Primary Play CTA */}
            <button
              type="button"
              data-start="true"
              onClick={handlePlayClick}
              className="w-full py-3 sm:py-3.5 rounded-2xl bg-[#811B2B] hover:bg-[#5C111E] active:translate-y-0.5 text-[#FFF5CC] font-rounded font-extrabold text-lg sm:text-xl tracking-wide border-2 border-[#5C111E] shadow-[0_4px_0_#5C111E] transition-all inline-flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Play Now</span>
            </button>

            {/* Steady 2x2 Vibrant Menu Grid */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenCustomize}
                className="flex items-center gap-2.5 p-2 rounded-2xl bg-[#FFFEF8] hover:bg-[#FFF5CC] border-2 border-[#811B2B]/25 hover:border-[#811B2B] active:translate-y-0.5 shadow-[0_3px_0_rgba(129,27,43,0.18)] transition-all text-left cursor-pointer"
              >
                <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#F5D76E] border border-[#811B2B]/25 text-[#811B2B] flex items-center justify-center shrink-0">
                  <Palette className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className="block font-rounded font-bold text-xs sm:text-sm text-[#2A161A] leading-tight">
                    Customize
                  </span>
                  <span className="hidden sm:block text-[11px] font-medium text-[#6C4D53] truncate">
                    Wardrobe &amp; Trails
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenMissions}
                className="flex items-center gap-2.5 p-2 rounded-2xl bg-[#FFFEF8] hover:bg-[#C5E7D4]/40 border-2 border-[#811B2B]/25 hover:border-[#811B2B] active:translate-y-0.5 shadow-[0_3px_0_rgba(129,27,43,0.18)] transition-all text-left cursor-pointer"
              >
                <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#C5E7D4] border border-[#2D6E4E]/30 text-[#1F4F38] flex items-center justify-center shrink-0">
                  <Award className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className="block font-rounded font-bold text-xs sm:text-sm text-[#2A161A] leading-tight">
                    Missions
                  </span>
                  <span className="hidden sm:block text-[11px] font-medium text-[#6C4D53] truncate">
                    {claimableMissions > 0 ? `${claimableMissions} reward ready` : 'Daily & Badges'}
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="flex items-center gap-2.5 p-2 rounded-2xl bg-[#FFFEF8] hover:bg-[#F8D9D8]/50 border-2 border-[#811B2B]/25 hover:border-[#811B2B] active:translate-y-0.5 shadow-[0_3px_0_rgba(129,27,43,0.18)] transition-all text-left cursor-pointer"
              >
                <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#F8D9D8] border border-[#811B2B]/25 text-[#811B2B] flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className="block font-rounded font-bold text-xs sm:text-sm text-[#2A161A] leading-tight">
                    Leaderboard
                  </span>
                  <span className="hidden sm:block text-[11px] font-medium text-[#6C4D53] truncate">
                    Top Bloom Runs
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenHowToPlay}
                className="flex items-center gap-2.5 p-2 rounded-2xl bg-[#FFFEF8] hover:bg-[#D9EEF5]/65 border-2 border-[#811B2B]/25 hover:border-[#811B2B] active:translate-y-0.5 shadow-[0_3px_0_rgba(129,27,43,0.18)] transition-all text-left cursor-pointer"
              >
                <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#D9EEF5] border border-[#2C6B82]/30 text-[#1F566B] flex items-center justify-center shrink-0">
                  <HelpCircle className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className="block font-rounded font-bold text-xs sm:text-sm text-[#2A161A] leading-tight">
                    How to Play
                  </span>
                  <span className="hidden sm:block text-[11px] font-medium text-[#6C4D53] truncate">
                    Controls &amp; Guide
                  </span>
                </span>
              </button>
            </div>
          </div>
          )}
        </div>
      </div>

      {/* Flat Borderless Control Hint in Bottom Safe Margin */}
      <div
        className={`flex flex-wrap items-center gap-2 text-xs font-bold text-[#2A161A] hud-light-outline ${
          embedded ? 'justify-start gap-x-6 pr-24 sm:pr-52' : 'justify-between'
        }`}
      >
        <span>Knotsnco · Everything Crochet</span>
        <span className="hidden sm:inline">
          ←/→ or A/D Switch Lane · ↑/Space Jump · ↓/S Slide · Esc Pause
        </span>
      </div>
    </div>
  );
}

interface PauseModalProps {
  phase: GamePhase;
  audioSettings: AudioSettings;
  onUpdateAudio: (next: AudioSettings) => void;
  onResume: () => void;
  onRestart: () => void;
  onExitHome: () => void;
}

export function PauseModal({
  phase,
  audioSettings,
  onUpdateAudio,
  onResume,
  onRestart,
  onExitHome,
}: PauseModalProps) {
  if (phase !== 'paused') return null;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(42, 22, 26, 0.58)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="w-full max-w-sm rounded-3xl bg-[#FFFEF8] border-2 border-[#811B2B] shadow-[0_10px_0_rgba(92,17,30,0.92)] overflow-hidden">
        <div className="bg-[#811B2B] px-6 py-4 border-b-2 border-[#F5D76E] text-center">
          <h2 id="pause-title" className="font-rounded text-2xl font-extrabold text-[#FFF5CC]">
            Run Paused
          </h2>
          <p className="text-xs sm:text-sm text-[#FFF5CC]/90 mt-0.5">
            Catch your breath in the crochet garden.
          </p>
        </div>

        <div className="p-6">
          {/* Sound Controls */}
          <div className="space-y-3 rounded-2xl bg-[#FFF5CC] p-4 border-2 border-[#811B2B]/20">
            <div className="flex items-center justify-between">
              <label htmlFor="pause-music-vol" className="text-xs font-bold text-[#2A161A]">
                Music
              </label>
              <button
                type="button"
                onClick={() =>
                  onUpdateAudio({ ...audioSettings, musicEnabled: !audioSettings.musicEnabled })
                }
                className={`text-xs font-bold px-3 py-1 rounded-xl border-2 cursor-pointer transition-colors ${
                  audioSettings.musicEnabled
                    ? 'bg-[#811B2B] text-[#FFF5CC] border-[#5C111E]'
                    : 'bg-[#FFFEF8] text-[#811B2B] border-[#811B2B]/30'
                }`}
              >
                {audioSettings.musicEnabled ? 'On' : 'Off'}
              </button>
            </div>
            <input
              id="pause-music-vol"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={audioSettings.musicVolume}
              onChange={(e) =>
                onUpdateAudio({ ...audioSettings, musicVolume: Number(e.target.value) })
              }
              className="w-full accent-[#811B2B]"
            />

            <div className="flex items-center justify-between pt-1">
              <label htmlFor="pause-sfx-vol" className="text-xs font-bold text-[#2A161A]">
                Sound Effects
              </label>
              <button
                type="button"
                onClick={() =>
                  onUpdateAudio({ ...audioSettings, sfxEnabled: !audioSettings.sfxEnabled })
                }
                className={`text-xs font-bold px-3 py-1 rounded-xl border-2 cursor-pointer transition-colors ${
                  audioSettings.sfxEnabled
                    ? 'bg-[#811B2B] text-[#FFF5CC] border-[#5C111E]'
                    : 'bg-[#FFFEF8] text-[#811B2B] border-[#811B2B]/30'
                }`}
              >
                {audioSettings.sfxEnabled ? 'On' : 'Off'}
              </button>
            </div>
            <input
              id="pause-sfx-vol"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={audioSettings.sfxVolume}
              onChange={(e) =>
                onUpdateAudio({ ...audioSettings, sfxVolume: Number(e.target.value) })
              }
              className="w-full accent-[#811B2B]"
            />
          </div>

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="w-full py-3 rounded-2xl bg-[#811B2B] hover:bg-[#5C111E] active:translate-y-0.5 text-[#FFF5CC] font-rounded font-extrabold text-base border-2 border-[#5C111E] shadow-[0_4px_0_#5C111E] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Resume</span>
            </button>

            <button
              type="button"
              onClick={onRestart}
              className="w-full py-2.5 rounded-2xl bg-[#F5D76E] hover:bg-[#ecc74b] active:translate-y-0.5 text-[#2A161A] font-rounded font-bold text-sm inline-flex items-center justify-center gap-2 border-2 border-[#811B2B]/30 shadow-[0_3px_0_rgba(129,27,43,0.2)] transition-all cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Restart Run</span>
            </button>

            <button
              type="button"
              onClick={onExitHome}
              className="w-full py-2.5 rounded-2xl bg-[#FFFEF8] hover:bg-[#F8D9D8]/60 text-[#6C4D53] font-rounded font-bold text-sm inline-flex items-center justify-center gap-2 border-2 border-[#811B2B]/20 transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Exit to Game Home</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  phase: GamePhase;
  runStats: RunStats | null;
  personalBest: number;
  isNewRecord: boolean;
  newlyUnlockedAchievements: AchievementDef[];
  initialNickname: string;
  onSubmitScore: (nickname: string) => Promise<{ ok: boolean; error?: string; rank?: number | null }>;
  onPlayAgain: () => void;
  onOpenLeaderboard: () => void;
  onReturnHome: () => void;
}

export function GameOverModal({
  phase,
  runStats,
  personalBest,
  isNewRecord,
  newlyUnlockedAchievements,
  initialNickname,
  onSubmitScore,
  onPlayAgain,
  onOpenLeaderboard,
  onReturnHome,
}: GameOverModalProps) {
  const [nickname, setNickname] = useState(initialNickname);
  const [submitting, setSubmitting] = useState(false);
  const [submittedRank, setSubmittedRank] = useState<number | null | undefined>(undefined);
  const [submitError, setSubmitError] = useState<string | null>(null);

  if (phase !== 'gameover' || !runStats) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    const res = await onSubmitScore(nickname);
    setSubmitting(false);
    if (res.ok) {
      setSubmittedRank(res.rank ?? null);
    } else {
      setSubmitError(res.error ?? 'Could not save score.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 overflow-y-auto"
      style={{ backgroundColor: 'rgba(42, 22, 26, 0.62)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-[#FFFEF8] border-2 border-[#811B2B] shadow-[0_10px_0_rgba(92,17,30,0.92)] overflow-hidden my-auto">
        <div className="bg-[#811B2B] px-6 py-4 border-b-2 border-[#F5D76E] flex items-center justify-center gap-3.5 text-left">
          <div className="w-14 h-14 rounded-2xl bg-[#FAF6F1] border-2 border-[#F5D76E] p-1 shrink-0 flex items-center justify-center overflow-hidden">
            <MascotPortrait
              view="front"
              alt="Official Knotsnco mascot"
              className="w-full h-full"
            />
          </div>
          <div>
            {isNewRecord && (
              <div className="mb-0.5 inline-flex items-center gap-1.5 text-xs font-rounded font-extrabold text-[#F5D76E] uppercase tracking-wider">
                <Sparkles className="w-4 h-4" />
                <span>New Personal Record!</span>
              </div>
            )}
            <h2 id="gameover-title" className="font-rounded text-2xl sm:text-3xl font-extrabold text-[#FFF5CC] leading-tight">
              Bloom Run Complete
            </h2>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          {/* Primary Score vs Personal Best */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#FFF5CC] p-3.5 text-center border-2 border-[#811B2B]/25">
              <div className="text-xs font-bold text-[#5C111E]">Final Score</div>
              <div className="font-mono-num text-2xl sm:text-3xl font-extrabold text-[#811B2B] mt-0.5">
                {runStats.score.toLocaleString()}
              </div>
            </div>
            <div className="rounded-2xl bg-[#D9EEF5] p-3.5 text-center border-2 border-[#2C6B82]/25">
              <div className="text-xs font-bold text-[#1F566B]">Personal Best</div>
              <div className="font-mono-num text-2xl sm:text-3xl font-extrabold text-[#2A161A] mt-0.5">
                {personalBest.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Vibrant Color-Blocked Run Breakdown */}
          <div className="mt-3 grid grid-cols-4 gap-2 text-center">
            <div className="rounded-2xl bg-[#D9EEF5]/55 border border-[#811B2B]/20 py-2 px-1">
              <div className="text-[11px] font-semibold text-[#5C111E]">Distance</div>
              <div className="font-mono-num text-sm font-extrabold text-[#2A161A] mt-0.5">
                {runStats.distance}m
              </div>
            </div>
            <div className="rounded-2xl bg-[#F8D9D8]/65 border border-[#811B2B]/20 py-2 px-1">
              <div className="text-[11px] font-semibold text-[#5C111E] inline-flex items-center gap-1">
                <FlowerIcon className="w-3.5 h-3.5" /> Blooms
              </div>
              <div className="font-mono-num text-sm font-extrabold text-[#2A161A] mt-0.5">
                {runStats.flowers}
              </div>
            </div>
            <div className="rounded-2xl bg-[#FFF5CC]/80 border border-[#811B2B]/20 py-2 px-1">
              <div className="text-[11px] font-semibold text-[#5C111E] inline-flex items-center gap-1">
                <BouquetIcon className="w-3.5 h-3.5" /> Bouquets
              </div>
              <div className="font-mono-num text-sm font-extrabold text-[#2A161A] mt-0.5">
                {runStats.bouquets}
              </div>
            </div>
            <div className="rounded-2xl bg-[#C5E7D4]/65 border border-[#2D6E4E]/25 py-2 px-1">
              <div className="text-[11px] font-semibold text-[#1F4F38] inline-flex items-center gap-1">
                <YarnSpoolIcon className="w-3.5 h-3.5" /> Yarn
              </div>
              <div className="font-mono-num text-sm font-extrabold text-[#2A161A] mt-0.5">
                +{runStats.yarn}
              </div>
            </div>
          </div>

          {newlyUnlockedAchievements.length > 0 && (
            <div className="mt-3 rounded-2xl bg-[#C5E7D4] border-2 border-[#2D6E4E]/30 p-3 text-xs text-[#2A161A]">
              <div className="font-rounded font-extrabold text-[#1F4F38]">
                Achievements Unlocked ({newlyUnlockedAchievements.length})
              </div>
              <div className="mt-1 space-y-0.5">
                {newlyUnlockedAchievements.map((a) => (
                  <div key={a.id} className="flex items-center justify-between">
                    <span className="font-semibold">{a.title}</span>
                    <span className="font-mono-num font-bold text-[#811B2B]">+{a.rewardYarn} Yarn</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Leaderboard Submission Form */}
          <form onSubmit={handleSubmit} className="mt-4">
            <label htmlFor="runner-nickname" className="block text-xs font-bold text-[#5C111E] mb-1">
              Post to Knotsnco Leaderboard (optional nickname)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="runner-nickname"
                type="text"
                maxLength={18}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Crochet Runner"
                disabled={submittedRank !== undefined}
                className="flex-1 px-3 py-2 rounded-xl border-2 border-[#811B2B]/30 bg-white text-sm font-medium text-[#2A161A] focus:outline-none focus:border-[#811B2B]"
              />
              <button
                type="submit"
                disabled={submitting || submittedRank !== undefined}
                className="px-4 py-2 rounded-xl bg-[#F5D76E] hover:bg-[#ecc74b] disabled:opacity-65 text-[#2A161A] font-rounded font-bold text-sm border-2 border-[#811B2B]/30 whitespace-nowrap transition-colors cursor-pointer"
              >
                {submittedRank !== undefined ? (
                  <span className="inline-flex items-center gap-1">
                    <Check className="w-4 h-4" /> Saved
                  </span>
                ) : submitting ? (
                  'Saving...'
                ) : (
                  'Post Score'
                )}
              </button>
            </div>
            {submitError && <p className="mt-1 text-xs text-[#811B2B] font-semibold">{submitError}</p>}
            {submittedRank !== undefined && (
              <p className="mt-1 text-xs text-[#2D6E4E] font-semibold">
                {submittedRank ? `Ranked #${submittedRank} on the All-Time board!` : 'Score saved to the Knotsnco leaderboard.'}
              </p>
            )}
          </form>

          {/* Actions */}
          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              data-start="true"
              onClick={() => {
                setSubmittedRank(undefined);
                setSubmitError(null);
                onPlayAgain();
              }}
              className="w-full py-3.5 rounded-2xl bg-[#811B2B] hover:bg-[#5C111E] active:translate-y-0.5 text-[#FFF5CC] font-rounded font-extrabold text-base border-2 border-[#5C111E] shadow-[0_4px_0_#5C111E] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Play Again</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="py-2.5 rounded-2xl bg-[#FFF5CC] hover:bg-[#F5D76E] text-[#2A161A] font-rounded font-bold text-sm inline-flex items-center justify-center gap-1.5 border-2 border-[#811B2B]/25 cursor-pointer transition-colors"
              >
                <Trophy className="w-4 h-4 text-[#811B2B]" />
                <span>Leaderboard</span>
              </button>
              <button
                type="button"
                onClick={onReturnHome}
                className="py-2.5 rounded-2xl bg-[#FFFEF8] hover:bg-[#F8D9D8]/60 text-[#2A161A] font-rounded font-bold text-sm inline-flex items-center justify-center gap-1.5 border-2 border-[#811B2B]/25 cursor-pointer transition-colors"
              >
                <Home className="w-4 h-4 text-[#811B2B]" />
                <span>Home</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
