import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Gamepad2,
  Moon,
  Pause,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { POWERUP_SPECS } from '../game/rules';
import type { HudSnapshot } from '../game/types';
import { BouquetIcon, FlowerIcon, PowerUpIcon, YarnSpoolIcon } from './Icons';

interface GameHUDProps {
  hud: HudSnapshot;
  isMuted: boolean;
  showTouchPad: boolean;
  onToggleTouchPad: () => void;
  onPause: () => void;
  onToggleMute: () => void;
  onMoveLeft: () => void;
  onMoveRight: () => void;
  onJump: () => void;
  onSlide: () => void;
}

export function GameHUD({
  hud,
  isMuted,
  showTouchPad,
  onToggleTouchPad,
  onPause,
  onToggleMute,
  onMoveLeft,
  onMoveRight,
  onJump,
  onSlide,
}: GameHUDProps) {
  if (hud.phase !== 'playing') return null;

  const dark = hud.isNightMode;

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:p-5 select-none"
      data-theme-mode={dark ? 'night' : 'day'}
      aria-live="polite"
    >
      {/* Top Perimeter Row: Score/Distance Left + Collectibles Center + Controls Right */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        {/* Top-Left: Score & Distance Readout */}
        <div
          className={`rounded-2xl px-3.5 py-2 sm:px-4 sm:py-2.5 border-2 transition-colors duration-700 ${
            dark
              ? 'bg-[#151D38] border-[#F5D76E]/75 shadow-[0_4px_0_rgba(11,15,32,0.9)]'
              : 'bg-[#FFFEF8] border-[#811B2B] shadow-[0_4px_0_rgba(129,27,43,0.85)]'
          }`}
        >
          <div className="flex items-baseline gap-2">
            <span
              className={`font-mono-num text-2xl sm:text-3xl font-extrabold leading-none transition-colors duration-700 ${
                dark ? 'text-[#FFF5CC]' : 'text-[#811B2B]'
              }`}
              data-testid="hud-score"
            >
              {hud.score.toLocaleString()}
            </span>
            {hud.multiplier > 1 && (
              <span
                className={`font-display text-xs sm:text-sm font-extrabold px-1.5 py-0.5 rounded-md ${
                  dark ? 'text-[#151D38] bg-[#F5D76E]' : 'text-[#FFF5CC] bg-[#811B2B]'
                }`}
              >
                {hud.multiplier}x
              </span>
            )}
          </div>
          <div
            className={`mt-1 flex items-center gap-2 text-[11px] sm:text-xs font-semibold transition-colors duration-700 ${
              dark ? 'text-[#C8D7F8]' : 'text-[#5C111E]'
            }`}
          >
            <span className="font-mono-num" data-testid="hud-distance">
              {hud.distance}m
            </span>
            <span aria-hidden="true">·</span>
            <span>{hud.worldName}</span>
            <span aria-hidden="true" className="hidden sm:inline">
              ·
            </span>
            <span className="hidden sm:inline">{hud.difficulty}</span>
            <span aria-hidden="true">·</span>
            <span
              className="inline-flex items-center gap-1"
              data-testid="hud-time-of-day"
              aria-label={dark ? 'Night mode' : 'Day mode'}
            >
              {dark ? (
                <Moon className="w-3.5 h-3.5 text-[#F5D76E]" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-[#D99B26]" />
              )}
            </span>
          </div>
        </div>

        {/* Top-Center: Collectibles Counter Strip */}
        <div
          className={`hidden md:flex items-center gap-4 rounded-2xl px-4 py-2.5 border-2 transition-colors duration-700 ${
            dark
              ? 'bg-[#1A2444] border-[#F5D76E]/75 shadow-[0_4px_0_rgba(11,15,32,0.9)]'
              : 'bg-[#FFF5CC] border-[#811B2B] shadow-[0_4px_0_rgba(129,27,43,0.85)]'
          }`}
        >
          <div className="flex items-center gap-1.5" title="Crochet Flowers">
            <FlowerIcon className="w-5 h-5" />
            <span
              className={`font-mono-num text-base font-extrabold transition-colors duration-700 ${
                dark ? 'text-[#FFF5CC]' : 'text-[#2A161A]'
              }`}
              data-testid="hud-flowers"
            >
              {hud.flowers}
            </span>
          </div>
          <span className={dark ? 'text-[#F5D76E]/35 font-bold' : 'text-[#811B2B]/35 font-bold'} aria-hidden="true">
            ·
          </span>
          <div className="flex items-center gap-1.5" title="Bouquets">
            <BouquetIcon className="w-5 h-5" />
            <span
              className={`font-mono-num text-base font-extrabold transition-colors duration-700 ${
                dark ? 'text-[#FFF5CC]' : 'text-[#2A161A]'
              }`}
              data-testid="hud-bouquets"
            >
              {hud.bouquets}
            </span>
          </div>
          <span className={dark ? 'text-[#F5D76E]/35 font-bold' : 'text-[#811B2B]/35 font-bold'} aria-hidden="true">
            ·
          </span>
          <div className="flex items-center gap-1.5" title="Yarn Spools">
            <YarnSpoolIcon className="w-5 h-5" />
            <span
              className={`font-mono-num text-base font-extrabold transition-colors duration-700 ${
                dark ? 'text-[#FFF5CC]' : 'text-[#2A161A]'
              }`}
              data-testid="hud-yarn"
            >
              {hud.yarn}
            </span>
          </div>
        </div>

        {/* Top-Right: Utility Controls */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleTouchPad();
            }}
            aria-label={showTouchPad ? 'Hide on-screen buttons' : 'Show on-screen buttons'}
            title="Toggle on-screen touch buttons"
            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center border-2 active:translate-y-0.5 transition-all cursor-pointer ${
              dark
                ? showTouchPad
                  ? 'bg-[#F5D76E] border-[#F5D76E] text-[#151D38] shadow-[0_3px_0_rgba(11,15,32,0.9)]'
                  : 'bg-[#151D38] border-[#F5D76E]/75 text-[#FFF5CC] hover:bg-[#222E54] shadow-[0_3px_0_rgba(11,15,32,0.9)]'
                : showTouchPad
                  ? 'bg-[#F5D76E] border-[#811B2B] text-[#811B2B] hover:bg-[#FFF5CC] shadow-[0_3px_0_rgba(129,27,43,0.85)]'
                  : 'bg-[#FFFEF8] border-[#811B2B] text-[#811B2B] hover:bg-[#FFF5CC] shadow-[0_3px_0_rgba(129,27,43,0.85)]'
            }`}
          >
            <Gamepad2 className="w-5 h-5" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            title="Mute / Unmute (M)"
            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center border-2 active:translate-y-0.5 transition-all cursor-pointer ${
              dark
                ? 'bg-[#151D38] border-[#F5D76E]/75 text-[#FFF5CC] hover:bg-[#222E54] shadow-[0_3px_0_rgba(11,15,32,0.9)]'
                : 'bg-[#FFFEF8] border-[#811B2B] text-[#811B2B] hover:bg-[#FFF5CC] shadow-[0_3px_0_rgba(129,27,43,0.85)]'
            }`}
          >
            {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause game"
            title="Pause (Esc)"
            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center border-2 active:translate-y-0.5 transition-all cursor-pointer ${
              dark
                ? 'border-[#F5D76E] bg-[#F5D76E] text-[#151D38] hover:bg-[#FFF5CC] shadow-[0_3px_0_rgba(11,15,32,0.9)]'
                : 'border-[#5C111E] bg-[#811B2B] text-[#FFF5CC] hover:bg-[#5C111E] shadow-[0_3px_0_#5C111E]'
            }`}
          >
            <Pause className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Compact Mobile Collectibles Row */}
      <div className="flex md:hidden justify-start mt-1.5">
        <div
          className={`inline-flex items-center gap-3 rounded-xl px-3 py-1 border text-xs font-bold transition-colors duration-700 ${
            dark
              ? 'border-[#F5D76E]/50 text-[#FFF5CC] bg-[#151D38]/95'
              : 'border-[#811B2B]/20 text-[#2A161A] bg-[#FFF5CC]/95'
          }`}
        >
          <span className="inline-flex items-center gap-1 font-mono-num">
            <FlowerIcon className="w-4 h-4" /> {hud.flowers}
          </span>
          <span className="inline-flex items-center gap-1 font-mono-num">
            <BouquetIcon className="w-4 h-4" /> {hud.bouquets}
          </span>
          <span className="inline-flex items-center gap-1 font-mono-num">
            <YarnSpoolIcon className="w-4 h-4" /> {hud.yarn}
          </span>
        </div>
      </div>

      {/* Transient World Transition Banner & Floating Event Feedback (Upper Third, never blocks mascot) */}
      <div className="flex-1 flex flex-col items-center justify-start pt-4 gap-2">
        {hud.bannerText && (
          <div
            className="px-5 py-2 rounded-2xl border-2 border-[#F5D76E] text-[#FFF5CC] font-display font-bold text-sm sm:text-base tracking-wide shadow-lg"
            style={{ backgroundColor: 'rgba(129, 27, 43, 0.94)' }}
          >
            {hud.bannerText}
          </div>
        )}

        {hud.floatingEvent && (
          <div
            key={hud.floatingEvent.id}
            className="px-3.5 py-1 rounded-xl font-display font-bold text-sm sm:text-base shadow-md border border-[#2A161A]/15"
            style={{
              backgroundColor:
                hud.floatingEvent.tone === 'gold'
                  ? 'rgba(245, 215, 110, 0.96)'
                  : hud.floatingEvent.tone === 'mint'
                    ? 'rgba(197, 231, 212, 0.96)'
                    : 'rgba(248, 217, 216, 0.96)',
              color: '#2A161A',
            }}
          >
            {hud.floatingEvent.text}
          </div>
        )}
      </div>

      {/* Bottom Area: Active Power-Up Timers + Optional Mobile On-Screen Touch Pad */}
      <div className="flex flex-col gap-3">
        {hud.activePowerUps.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {hud.activePowerUps.map((p) => {
              const spec = POWERUP_SPECS[p.type];
              const pct = Math.max(0, Math.min(100, (p.remaining / p.duration) * 100));
              return (
                <div
                  key={p.type}
                  className={`flex items-center gap-2 rounded-xl px-3 py-1.5 border-2 shadow-md min-w-[136px] transition-colors duration-700 ${
                    dark
                      ? 'bg-[#151D38]/95 border-[#F5D76E]/70'
                      : 'bg-[#FFFEF8]/95 border-[#811B2B]/25'
                  }`}
                >
                  <PowerUpIcon type={p.type} className="w-5 h-5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div
                      className={`flex items-center justify-between gap-2 text-xs font-bold ${
                        dark ? 'text-[#FFF5CC]' : 'text-[#2A161A]'
                      }`}
                    >
                      <span className="truncate">{spec.shortLabel}</span>
                      <span className={`font-mono-num ${dark ? 'text-[#F5D76E]' : 'text-[#811B2B]'}`}>
                        {p.remaining.toFixed(1)}s
                      </span>
                    </div>
                    <div
                      className={`mt-1 h-1.5 w-full rounded-full overflow-hidden ${
                        dark ? 'bg-[#26345E]' : 'bg-[#F8D9D8]'
                      }`}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-100"
                        style={{ width: `${pct}%`, backgroundColor: dark ? '#F5D76E' : '#811B2B' }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {showTouchPad && (
          <div className="flex items-end justify-between gap-4 pb-1 pointer-events-auto">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                tabIndex={-1}
                data-testid="touch-left"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onMoveLeft();
                }}
                aria-label="Move lane left"
                className={`w-[60px] h-[60px] rounded-2xl border-2 active:scale-90 flex items-center justify-center shadow-md cursor-pointer touch-none select-none transition-transform ${
                  dark
                    ? 'bg-[#151D38]/92 border-[#F5D76E]/80 text-[#FFF5CC]'
                    : 'bg-[#FFFEF8]/92 border-[#811B2B]/45 text-[#811B2B]'
                }`}
              >
                <ArrowLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                data-testid="touch-right"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onMoveRight();
                }}
                aria-label="Move lane right"
                className={`w-[60px] h-[60px] rounded-2xl border-2 active:scale-90 flex items-center justify-center shadow-md cursor-pointer touch-none select-none transition-transform ${
                  dark
                    ? 'bg-[#151D38]/92 border-[#F5D76E]/80 text-[#FFF5CC]'
                    : 'bg-[#FFFEF8]/92 border-[#811B2B]/45 text-[#811B2B]'
                }`}
              >
                <ArrowRight className="w-6 h-6" />
              </button>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                tabIndex={-1}
                data-testid="touch-slide"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onSlide();
                }}
                aria-label="Slide under obstacle"
                className={`w-[60px] h-[60px] rounded-2xl border-2 active:scale-90 flex items-center justify-center shadow-md cursor-pointer touch-none select-none transition-transform ${
                  dark
                    ? 'bg-[#222F57]/92 border-[#F5D76E]/80 text-[#F5D76E]'
                    : 'bg-[#FFF5CC]/94 border-[#811B2B]/45 text-[#811B2B]'
                }`}
              >
                <ArrowDown className="w-6 h-6" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                data-testid="touch-jump"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onJump();
                }}
                aria-label="Jump over obstacle"
                className={`w-[60px] h-[60px] rounded-2xl border-2 active:scale-90 flex items-center justify-center shadow-md cursor-pointer touch-none select-none transition-transform ${
                  dark
                    ? 'bg-[#F5D76E] border-[#FFF5CC] text-[#151D38]'
                    : 'bg-[#811B2B] border-[#5C111E] text-[#FFF5CC]'
                }`}
              >
                <ArrowUp className="w-6 h-6" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
