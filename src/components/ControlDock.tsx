import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  MailOpen,
  PenLine,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Bell,
  BellOff,
} from 'lucide-react';
import type { CameraPreset } from '../three/WonderlandEngine';
import { getCursorTheme, useCursorTheme } from '../lib/cursorThemes';
import { CursorOptions, CursorThumb } from './CursorPicker';

interface ControlDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  musicPlaying: boolean;
  onToggleMusic: () => void;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  reducedMotion: boolean;
  onToggleReducedMotion: () => void;
  activePreset: CameraPreset;
  onSelectPreset: (preset: CameraPreset) => void;
  onOpenCard: () => void;
  onOpenPersonalize?: () => void;
  onReplay?: () => void;
  cardOpen: boolean;
  showOpenButton?: boolean;
}

const CAMERA_OPTIONS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'overview', label: 'Village' },
  { id: 'tree', label: 'Tree' },
  { id: 'globe', label: 'Snow Globe' },
  { id: 'sky', label: 'Sky & Santa' },
];

export function ControlDock({
  collapsed,
  onToggleCollapse,
  musicPlaying,
  onToggleMusic,
  sfxEnabled,
  onToggleSfx,
  reducedMotion,
  onToggleReducedMotion,
  activePreset,
  onSelectPreset,
  onOpenCard,
  onOpenPersonalize,
  onReplay,
  cardOpen,
  showOpenButton = false,
}: ControlDockProps) {
  const [cursorOpen, setCursorOpen] = useState(false);
  const { cursor } = useCursorTheme();
  const activeCursor = getCursorTheme(cursor);

  return (
    <div className="pointer-events-none fixed right-0 bottom-4 left-0 z-30 flex flex-col items-center px-3">
      {/* Cursor style options panel */}
      {cursorOpen && !collapsed && (
        <div
          id="cursor-options"
          className="surface-night pointer-events-auto mb-1.5 max-w-[min(1080px,96vw)] rounded-2xl px-3 py-2"
        >
          <p className="px-0.5 pb-1.5 text-[11px] font-medium tracking-[0.14em] text-[#e4b85e]">
            Cursor Style
          </p>
          <CursorOptions onSelected={() => setCursorOpen(false)} />
        </div>
      )}

      {/* Collapse / Expand toggle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Show controls' : 'Hide controls'}
        className="surface-night pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1 text-xs font-medium text-[#d9e7fa] transition-colors hover:text-[#f6df9d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6df9d]"
      >
        {collapsed ? (
          <>
            <ChevronUp className="h-3.5 w-3.5" />
            <span>Show Controls</span>
          </>
        ) : (
          <>
            <ChevronDown className="h-3.5 w-3.5" />
            <span>Hide Controls</span>
          </>
        )}
      </button>

      {/* Main bottom control dock (solid translucent rgba, zero backdrop-filter over WebGL) */}
      {!collapsed && (
        <nav
          aria-label="Wonderland scene controls"
          className="surface-night pointer-events-auto flex max-w-[min(1080px,96vw)] flex-nowrap items-center gap-1.5 overflow-x-auto rounded-2xl px-2.5 py-1.5 sm:gap-2 sm:px-3.5 sm:py-2"
        >
          {/* Card toggle / Personalize / Replay */}
          {!cardOpen && showOpenButton && (
            <button
              type="button"
              onClick={onOpenCard}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#e4b85e] px-3 py-1.5 text-xs font-semibold text-[#081224] transition-colors hover:bg-[#f2ce7f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6df9d]"
            >
              <MailOpen className="h-3.5 w-3.5" />
              <span>Open Card</span>
            </button>
          )}

          {onOpenPersonalize && (
            <button
              type="button"
              onClick={onOpenPersonalize}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#e4b85e]/45 px-2.5 py-1.5 text-xs font-medium text-[#f6df9d] transition-colors hover:bg-[#e4b85e]/14 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6df9d]"
            >
              <PenLine className="h-3.5 w-3.5" />
              <span>Personalize</span>
            </button>
          )}

          {onReplay && (
            <button
              type="button"
              onClick={onReplay}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/14 px-2.5 py-1.5 text-xs font-medium text-[#dbe8f9] transition-colors hover:border-[#e4b85e]/55 hover:text-[#f6df9d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6df9d]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Replay Surprise</span>
            </button>
          )}

          <span aria-hidden="true" className="hidden h-5 w-px shrink-0 bg-white/12 sm:inline-block" />

          {/* Camera focus segmented selector */}
          <div className="flex shrink-0 items-center gap-1" role="group" aria-label="Camera views">
            {CAMERA_OPTIONS.map((opt) => {
              const active = activePreset === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectPreset(opt.id)}
                  className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6df9d] ${
                    active
                      ? 'bg-[#e4b85e]/20 text-[#f6df9d]'
                      : 'text-[#b5cae6] hover:bg-white/6 hover:text-[#f4f8fc]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <span aria-hidden="true" className="hidden h-5 w-px shrink-0 bg-white/12 sm:inline-block" />

          {/* Audio & Motion controls */}
          <button
            type="button"
            onClick={onToggleMusic}
            aria-pressed={musicPlaying}
            aria-label={musicPlaying ? 'Pause Christmas music' : 'Play Christmas music'}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6df9d] ${
              musicPlaying
                ? 'bg-[#1a5c45]/45 text-[#d9f7ea]'
                : 'text-[#c9d7ee] hover:bg-white/6 hover:text-[#f4f8fc]'
            }`}
          >
            {musicPlaying ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            <span>{musicPlaying ? 'Music On' : 'Play Music'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleSfx}
            aria-pressed={sfxEnabled}
            aria-label={sfxEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#c9d7ee] transition-colors hover:bg-white/6 hover:text-[#f4f8fc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6df9d]"
          >
            {sfxEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
            <span>{sfxEnabled ? 'Bells On' : 'Bells Off'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleReducedMotion}
            aria-pressed={reducedMotion}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6df9d] ${
              reducedMotion
                ? 'bg-[#e4b85e]/20 text-[#f6df9d]'
                : 'text-[#c9d7ee] hover:bg-white/6 hover:text-[#f4f8fc]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{reducedMotion ? 'Still View' : '3D Motion'}</span>
          </button>

          <span aria-hidden="true" className="hidden h-5 w-px shrink-0 bg-white/12 sm:inline-block" />

          {/* Cursor style picker */}
          <button
            type="button"
            onClick={() => setCursorOpen((open) => !open)}
            aria-expanded={cursorOpen}
            aria-controls="cursor-options"
            aria-label={`Change cursor style. Current: ${activeCursor.label}`}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6df9d] ${
              cursorOpen
                ? 'bg-[#e4b85e]/20 text-[#f6df9d]'
                : 'text-[#c9d7ee] hover:bg-white/6 hover:text-[#f4f8fc]'
            }`}
          >
            <CursorThumb theme={activeCursor} className="h-3.5 w-3.5" />
            <span>Cursor</span>
          </button>
        </nav>
      )}
    </div>
  );
}
