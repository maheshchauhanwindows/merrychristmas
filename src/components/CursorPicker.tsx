import { useEffect, useRef, useState } from 'react';
import { Check, MousePointer } from 'lucide-react';
import {
  CURSOR_THEMES,
  getCursorTheme,
  useCursorTheme,
  type CursorTheme,
} from '../lib/cursorThemes';

export function CursorThumb({
  theme,
  className = 'h-6 w-6',
}: {
  theme: CursorTheme;
  className?: string;
}) {
  if (!theme.image) {
    return <MousePointer aria-hidden="true" className={className} strokeWidth={1.8} />;
  }
  return <img src={theme.image} alt="" aria-hidden="true" draggable={false} className={`object-contain ${className}`} />;
}

export function CursorOptions({
  layout = 'row',
  onSelected,
  className = '',
}: {
  layout?: 'row' | 'column';
  onSelected?: () => void;
  className?: string;
}) {
  const { cursor, setCursor } = useCursorTheme();

  return (
    <div
      role="group"
      aria-label="Cursor style"
      className={`flex gap-1.5 ${layout === 'column' ? 'flex-col' : 'flex-wrap items-center'} ${className}`}
    >
      {CURSOR_THEMES.map((theme) => {
        const active = cursor === theme.id;
        return (
          <button
            key={theme.id}
            type="button"
            aria-pressed={active}
            onClick={() => {
              setCursor(theme.id);
              onSelected?.();
            }}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6df9d] ${
              layout === 'column' ? 'w-full justify-start' : ''
            } ${
              active
                ? 'border-[#e4b85e]/70 bg-[#e4b85e]/20 text-[#f6df9d]'
                : 'border-white/12 text-[#c9d7ee] hover:border-[#e4b85e]/45 hover:bg-white/6 hover:text-[#f4f8fc]'
            }`}
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/6">
              <CursorThumb theme={theme} className="h-5 w-5" />
            </span>
            <span className="whitespace-nowrap">{theme.label}</span>
            {active && <Check className="ml-auto h-3 w-3 shrink-0" />}
          </button>
        );
      })}
    </div>
  );
}

export function CursorPicker({
  direction = 'down',
  className = '',
}: {
  direction?: 'up' | 'down';
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const { cursor } = useCursorTheme();
  const rootRef = useRef<HTMLDivElement>(null);
  const current = getCursorTheme(cursor);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={`Change cursor style. Current: ${current.label}`}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/16 px-2.5 py-1.5 text-xs font-medium text-[#d9e7fa] transition-colors hover:border-[#e4b85e]/55 hover:text-[#f6df9d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6df9d]"
      >
        <CursorThumb theme={current} className="h-4 w-4" />
        <span>Cursor</span>
      </button>

      {open && (
        <div
          className={`surface-night absolute right-0 z-50 w-64 rounded-xl p-2 ${
            direction === 'up' ? 'bottom-full mb-2' : 'top-full mt-2'
          }`}
        >
          <p className="px-1.5 pb-1.5 text-[11px] font-medium tracking-[0.14em] text-[#e4b85e]">
            Cursor Style
          </p>
          <CursorOptions layout="column" onSelected={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}
