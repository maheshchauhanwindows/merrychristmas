import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type CursorThemeId = 'default' | 'santa' | 'grinch' | 'ice' | 'sock' | 'candycane';

export interface CursorTheme {
  id: CursorThemeId;
  label: string;
  image?: string;
}

export const CURSOR_THEMES: CursorTheme[] = [
  { id: 'default', label: 'Default' },
  { id: 'santa', label: "Santa's Hand", image: '/cursors/santa-hand.svg' },
  { id: 'grinch', label: "Grinch's Hand", image: '/cursors/grinch-hand.svg' },
  { id: 'ice', label: 'Ice Crystal', image: '/cursors/ice-crystal.svg' },
  { id: 'sock', label: 'Christmas Sock', image: '/cursors/stocking.svg' },
  { id: 'candycane', label: 'Candy Cane', image: '/cursors/candy-cane.svg' },
];

export const CURSOR_STORAGE_KEY = 'merrychristmas:cursor-theme';

export function isCursorThemeId(value: unknown): value is CursorThemeId {
  return typeof value === 'string' && CURSOR_THEMES.some((theme) => theme.id === value);
}

export function getCursorTheme(id: CursorThemeId): CursorTheme {
  return CURSOR_THEMES.find((theme) => theme.id === id) ?? CURSOR_THEMES[0];
}

function readStoredCursorTheme(): CursorThemeId {
  if (typeof window === 'undefined') return 'default';
  try {
    const stored = window.localStorage.getItem(CURSOR_STORAGE_KEY);
    return isCursorThemeId(stored) ? stored : 'default';
  } catch {
    return 'default';
  }
}

interface CursorThemeContextValue {
  cursor: CursorThemeId;
  setCursor: (id: CursorThemeId) => void;
}

const CursorThemeContext = createContext<CursorThemeContextValue>({
  cursor: 'default',
  setCursor: () => undefined,
});

export function CursorThemeProvider({ children }: { children: ReactNode }) {
  const [cursor, setCursor] = useState<CursorThemeId>(readStoredCursorTheme);

  useEffect(() => {
    document.documentElement.dataset.cursor = cursor;
    try {
      window.localStorage.setItem(CURSOR_STORAGE_KEY, cursor);
    } catch {
      // Storage can be unavailable in private mode. The cursor still works for this visit.
    }
  }, [cursor]);

  return (
    <CursorThemeContext.Provider value={{ cursor, setCursor }}>
      {children}
    </CursorThemeContext.Provider>
  );
}

export function useCursorTheme(): CursorThemeContextValue {
  return useContext(CursorThemeContext);
}
