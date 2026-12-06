import { DEFAULT_BIRTHDAY_CONFIG, type BirthdaySettings } from './birthdayConfig';

/** Compact keys to keep shareable URLs & Heart QR codes short and easy to scan */
interface CompactPayload {
  r?: string; // recipientName
  s?: string; // senderName
  m?: string; // matrixText
  t?: BirthdaySettings['theme'];
  c1?: string;
  c2?: string;
  q?: string; // sequenceText
  sc?: string; // sequenceColor
  cd?: 3 | 5 | 10;
  eb?: 0 | 1;
  eh?: 0 | 1;
  mp?: BirthdaySettings['musicPreset'];
  au?: string; // customAudioUrl (only http/https or relative path)
  p?: Array<{ i?: string; c: string }>; // pages
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64url: string): string {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const binary = atob(b64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Encodes all customized wishes, book captions, colors, and non-dataURL image paths
 * into a compact URL parameter so recipients scanning the QR code get every wish!
 */
export function encodeShareData(settings: BirthdaySettings): string {
  const payload: CompactPayload = {
    r: settings.recipientName,
    s: settings.senderName,
    m: settings.matrixText,
    t: settings.theme,
    q: settings.sequenceText,
    cd: settings.countdownSeconds,
    eb: settings.enableBook ? 1 : 0,
    eh: settings.enableHeart ? 1 : 0,
    mp: settings.musicPreset,
    p: settings.pages.map((pg, idx) => {
      const isSafeUrl =
        pg.image &&
        !pg.image.startsWith('data:') &&
        !pg.image.startsWith('blob:') &&
        pg.image.length < 300;
      const defaultImg = DEFAULT_BIRTHDAY_CONFIG.pages[idx]?.image;
      return {
        c: pg.caption,
        ...(isSafeUrl && pg.image !== defaultImg ? { i: pg.image } : {}),
      };
    }),
  };

  if (settings.theme === 'custom') {
    payload.c1 = settings.matrixColor1;
    payload.c2 = settings.matrixColor2;
    payload.sc = settings.sequenceColor;
  }

  if (
    settings.musicPreset === 'custom' &&
    settings.customAudioUrl &&
    !settings.customAudioUrl.startsWith('blob:') &&
    !settings.customAudioUrl.startsWith('data:')
  ) {
    payload.au = settings.customAudioUrl;
  }

  return toBase64Url(JSON.stringify(payload));
}

/**
 * Reads shared birthday settings from ?d=... or #d=... in the current URL.
 */
export function decodeShareDataFromUrl(): BirthdaySettings | null {
  if (typeof window === 'undefined') return null;

  const params = new URLSearchParams(window.location.search);
  let raw = params.get('d');

  if (!raw && window.location.hash.includes('d=')) {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    raw = hashParams.get('d');
  }

  if (!raw) return null;

  try {
    const json = fromBase64Url(raw);
    const parsed = JSON.parse(json) as CompactPayload;
    const fallbackPages = DEFAULT_BIRTHDAY_CONFIG.pages;

    const pages =
      Array.isArray(parsed.p) && parsed.p.length > 0
        ? parsed.p.map((item, idx) => ({
            id: `shared-${idx + 1}`,
            image: item.i || fallbackPages[idx % fallbackPages.length].image,
            caption: item.c || '',
          }))
        : fallbackPages;

    return {
      ...DEFAULT_BIRTHDAY_CONFIG,
      recipientName: parsed.r ?? DEFAULT_BIRTHDAY_CONFIG.recipientName,
      senderName: parsed.s ?? DEFAULT_BIRTHDAY_CONFIG.senderName,
      matrixText: parsed.m ?? DEFAULT_BIRTHDAY_CONFIG.matrixText,
      theme: parsed.t ?? DEFAULT_BIRTHDAY_CONFIG.theme,
      matrixColor1: parsed.c1 ?? DEFAULT_BIRTHDAY_CONFIG.matrixColor1,
      matrixColor2: parsed.c2 ?? DEFAULT_BIRTHDAY_CONFIG.matrixColor2,
      sequenceText: parsed.q ?? DEFAULT_BIRTHDAY_CONFIG.sequenceText,
      sequenceColor: parsed.sc ?? DEFAULT_BIRTHDAY_CONFIG.sequenceColor,
      countdownSeconds: parsed.cd ?? DEFAULT_BIRTHDAY_CONFIG.countdownSeconds,
      enableBook: parsed.eb !== undefined ? parsed.eb === 1 : DEFAULT_BIRTHDAY_CONFIG.enableBook,
      enableHeart: parsed.eh !== undefined ? parsed.eh === 1 : DEFAULT_BIRTHDAY_CONFIG.enableHeart,
      musicPreset: parsed.mp ?? DEFAULT_BIRTHDAY_CONFIG.musicPreset,
      customAudioUrl: parsed.au ?? DEFAULT_BIRTHDAY_CONFIG.customAudioUrl,
      pages,
    };
  } catch {
    return null;
  }
}

/**
 * Generates a ready-to-commit src/birthdayConfig.ts file so the user can save
 * their exact wishes & photos permanently into their GitHub repository.
 */
export function generateBirthdayConfigTs(settings: BirthdaySettings): string {
  const safeConfig: BirthdaySettings = {
    ...settings,
    customAudioUrl: settings.customAudioUrl.startsWith('blob:') ? '' : settings.customAudioUrl,
  };

  return `export interface BookPageItem {
  id: string;
  image: string;
  caption: string;
}

export interface BirthdaySettings {
  recipientName: string;
  senderName: string;
  matrixText: string;
  theme: 'pink' | 'blue' | 'purple' | 'custom';
  matrixColor1: string;
  matrixColor2: string;
  sequenceText: string;
  sequenceColor: string;
  countdownSeconds: 3 | 5 | 10;
  enableBook: boolean;
  enableHeart: boolean;
  musicPreset: 'happy-birthday' | 'piano-dream' | 'music-box' | 'custom';
  customAudioUrl: string;
  pages: BookPageItem[];
}

export const DEFAULT_BIRTHDAY_CONFIG: BirthdaySettings = ${JSON.stringify(safeConfig, null, 2)};
`;
}

