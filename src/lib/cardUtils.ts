import { z } from 'zod';

export type CardThemeId = 'midnight-gold' | 'emerald-pine' | 'frost-crystal' | 'royal-crimson';

export const CARD_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const PHOTO_DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,/;
export const MAX_PHOTO_DATA_URL_LENGTH = 350000;
export const MAX_RECEIVER_NAME = 80;
export const MAX_SENDER_NAME = 80;
export const MAX_MESSAGE_LENGTH = 1200;

export const CardThemeIdSchema = z.enum([
  'midnight-gold',
  'emerald-pine',
  'frost-crystal',
  'royal-crimson',
]);

export const GreetingCardInputSchema = z.object({
  receiverName: z
    .string()
    .trim()
    .min(1, 'Receiver name is required.')
    .max(MAX_RECEIVER_NAME, `Receiver name must be ${MAX_RECEIVER_NAME} characters or fewer.`),
  senderName: z
    .string()
    .trim()
    .max(MAX_SENDER_NAME, `Sender name must be ${MAX_SENDER_NAME} characters or fewer.`),
  message: z
    .string()
    .trim()
    .min(1, 'Please write a Christmas message.')
    .max(MAX_MESSAGE_LENGTH, `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`),
  theme: CardThemeIdSchema,
  musicEnabled: z.boolean(),
  published: z.boolean(),
});

export type GreetingCardInput = z.infer<typeof GreetingCardInputSchema>;

export interface GreetingCardRecord extends GreetingCardInput {
  id: string;
  hasPhoto: boolean;
  ownerUid: string;
  createdAtIso: string;
  updatedAtIso: string;
  photoDataUrl?: string | null;
}

export interface CardThemeConfig {
  id: CardThemeId;
  label: string;
  description: string;
  surfaceClass: string;
  accentColor: string;
  borderColor: string;
  sealColor: string;
  emblemImage: string;
  defaultIllustration: string;
  badgeTextColor: string;
}

export const DEFAULT_CARD_ILLUSTRATION =
  '/src/assets/images/santa_wonderland_art_1797877262487.jpg';

export const CARD_THEMES: Record<CardThemeId, CardThemeConfig> = {
  'midnight-gold': {
    id: 'midnight-gold',
    label: 'Midnight Gold',
    description: 'Deep starlit navy with gilded foil borders.',
    surfaceClass: 'surface-card-midnight',
    accentColor: '#e4b85e',
    borderColor: 'rgba(228, 184, 94, 0.45)',
    sealColor: '#b7892e',
    emblemImage: DEFAULT_CARD_ILLUSTRATION,
    defaultIllustration: DEFAULT_CARD_ILLUSTRATION,
    badgeTextColor: '#f6df9d',
  },
  'emerald-pine': {
    id: 'emerald-pine',
    label: 'Emerald Pine',
    description: 'Velvet alpine evergreen with antique brass accents.',
    surfaceClass: 'surface-card-emerald',
    accentColor: '#d9b465',
    borderColor: 'rgba(217, 180, 101, 0.45)',
    sealColor: '#1e6b52',
    emblemImage: '/src/assets/images/theme_emerald_emblem_1797873410584.jpg',
    defaultIllustration: DEFAULT_CARD_ILLUSTRATION,
    badgeTextColor: '#d9f2e6',
  },
  'frost-crystal': {
    id: 'frost-crystal',
    label: 'Frost Crystal',
    description: 'Sapphire ice shimmer with champagne silver trim.',
    surfaceClass: 'surface-card-frost',
    accentColor: '#a9d6f5',
    borderColor: 'rgba(169, 214, 245, 0.48)',
    sealColor: '#3f7fb8',
    emblemImage: '/src/assets/images/theme_frost_emblem_1797873411174.jpg',
    defaultIllustration: DEFAULT_CARD_ILLUSTRATION,
    badgeTextColor: '#d6ecfb',
  },
  'royal-crimson': {
    id: 'royal-crimson',
    label: 'Royal Crimson',
    description: 'Heirloom burgundy velvet paired with warm gold leaf.',
    surfaceClass: 'surface-card-crimson',
    accentColor: '#e9c473',
    borderColor: 'rgba(233, 196, 115, 0.48)',
    sealColor: '#9b2234',
    emblemImage: '/src/assets/images/theme_crimson_emblem_1797873410421.jpg',
    defaultIllustration: DEFAULT_CARD_ILLUSTRATION,
    badgeTextColor: '#f8dfd7',
  },
};

export const THEME_LIST: CardThemeConfig[] = Object.values(CARD_THEMES);

export const DEFAULT_MESSAGE_TEMPLATE =
  'May your Christmas be filled with endless happiness, magical moments, warm laughter, and beautiful memories.\n\nWishing you a wondrous holiday season and a bright, joyful New Year ahead.';

export const DEMO_CARDS: Record<string, GreetingCardRecord> = {
  'demo-noel': {
    id: 'demo-noel',
    receiverName: 'Dear Friend',
    senderName: 'MerryChristmas',
    message:
      'May your Christmas sparkle with moments of warmth, peaceful wonder, and genuine joy.\n\nAs snow gently falls across the winter village, may every star in the sky carry a wish for happiness in the year ahead.',
    theme: 'midnight-gold',
    musicEnabled: true,
    hasPhoto: false,
    published: true,
    ownerUid: 'demo',
    createdAtIso: '2026-12-21T00:00:00.000Z',
    updatedAtIso: '2026-12-21T00:00:00.000Z',
    photoDataUrl: null,
  },
};

export const GIFT_SURPRISES: { title: string; note: string }[] = [
  {
    title: 'Golden Wish Unlocked',
    note: 'May a pocket of unexpected magic brighten every single week of your coming year.',
  },
  {
    title: 'Cozy Hearth Blessing',
    note: 'Wishing you quiet candlelit evenings, hot cocoa, and laughter that lingers long past midnight.',
  },
  {
    title: 'Northern Star Keepsake',
    note: 'Wherever the new year leads you, may peace and good fortune light your path home.',
  },
  {
    title: 'Snowflake Promise',
    note: 'Like every snowflake in the winter sky, may your year bring rare, unforgettable moments.',
  },
  {
    title: 'Ribbon of Joy',
    note: 'Here is to warm reunions, gentle mornings, and dreams wrapped neatly in hope.',
  },
];

export function isValidCardId(id: string): boolean {
  return typeof id === 'string' && id.length >= 4 && id.length <= 64 && CARD_ID_REGEX.test(id);
}

export function slugifyNameForCardId(name: string): string {
  const clean = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  return clean || 'noel';
}

export function generateUniqueCardId(receiverName: string, randomSuffix?: string): string {
  const prefix = slugifyNameForCardId(receiverName);
  let suffix = randomSuffix;
  if (!suffix) {
    const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
    const bytes = new Uint8Array(6);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    suffix = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  }
  const combined = `${prefix}-${suffix}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return combined.length >= 4 ? combined : `card-${suffix}`;
}

export function isSafePhotoDataUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  if (value.length < 32 || value.length > MAX_PHOTO_DATA_URL_LENGTH) return false;
  return PHOTO_DATA_URL_REGEX.test(value);
}

export function splitMessageParagraphs(message: string): string[] {
  return message
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export function buildCardShareUrl(origin: string, cardId: string): string {
  const normalizedOrigin = origin.replace(/\/+$/, '');
  return `${normalizedOrigin}/card/${encodeURIComponent(cardId)}`;
}

export function buildWhatsAppShareUrl(receiverName: string, shareUrl: string): string {
  const safeName = receiverName.trim() || 'friend';
  const text = `Merry Christmas, ${safeName}! I made a magical 3D Christmas surprise card just for you. Open it here: ${shareUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function formatDisplayDate(iso: string): string {
  if (!iso) return 'Just now';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Just now';
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function parseAppRoute(pathname: string):
  | { view: 'home' }
  | { view: 'admin' }
  | { view: 'card'; cardId: string } {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/admin') {
    return { view: 'admin' };
  }
  const match = normalized.match(/^\/card\/([^/]+)$/);
  if (match && match[1]) {
    try {
      return { view: 'card', cardId: decodeURIComponent(match[1]) };
    } catch {
      return { view: 'card', cardId: match[1] };
    }
  }
  return { view: 'home' };
}
