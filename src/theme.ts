import { Platform, type ImageSourcePropType } from 'react-native';

export const USE_NATIVE = Platform.OS !== 'web';

/** Passes CSS-only enhancements (like backdropFilter/maskImage) safely on web only. */
export function webStyle(style: Record<string, string | number>): object | undefined {
  return Platform.OS === 'web' ? style : undefined;
}

export const colors = {
  sky: '#8EC9DC',
  cream: '#FFFBF3',
  creamSoft: '#F6EFE1',
  creamGlass: 'rgba(255, 251, 243, 0.92)',
  ink: '#183046',
  inkSoft: '#496173',
  inkMuted: '#7B8E9C',
  line: '#E6DCC8',
  coral: '#D86643',
  gold: '#DE8D2A',
  goldSoft: '#FDF0D8',
  teal: '#287D92',
  tealSoft: '#E2F2F5',
  peachSoft: '#FDEBE2',
  blue: '#4B6DA3',
  blueSoft: '#E7EEF8',
  scrim: 'rgba(18, 46, 66, 0.36)',
  danger: '#BE4A3A',
} as const;

export const fonts = {
  serif: 'Fraunces_400Regular',
  serifMed: 'Fraunces_500Medium',
  serifSemi: 'Fraunces_600SemiBold',
  serifItalic: 'Fraunces_400Regular_Italic',
  sans: 'PlusJakartaSans_400Regular',
  sansMed: 'PlusJakartaSans_500Medium',
  sansSemi: 'PlusJakartaSans_600SemiBold',
} as const;

export type NoteKind = 'wish' | 'joy' | 'worry';
export type SkyMood = 'morning' | 'golden' | 'night';

export const MOOD_ORDER: SkyMood[] = ['morning', 'golden', 'night'];

export interface MoodMeta {
  id: SkyMood;
  label: string;
  tagline: string;
  darkText: boolean;
  skyBg: string;
  scrim: string;
  cardBg: string;
  /** Subtle web color-grade matching each floating keepsake to the painting's ambient light. */
  spriteFilter: string;
  luminousFilter: string;
  shadowColor: string;
}

export const MOODS: Record<SkyMood, MoodMeta> = {
  morning: {
    id: 'morning',
    label: 'Morning',
    tagline: 'Soft coastal light',
    darkText: true,
    skyBg: '#8EC9DC',
    scrim: 'rgba(18, 46, 66, 0.36)',
    cardBg: '#FFFBF3',
    // Canonical 5-function list shared across all 3 moods so CSS filter smoothly interpolates (zero snap)
    spriteFilter: 'sepia(0) saturate(1) brightness(1) contrast(1) hue-rotate(0deg)',
    luminousFilter: 'sepia(0) saturate(1) brightness(1)',
    shadowColor: '#124963',
  },
  golden: {
    id: 'golden',
    label: 'Golden hour',
    tagline: 'Warm evening tide',
    darkText: false,
    skyBg: '#7A99A8',
    scrim: 'rgba(34, 30, 44, 0.44)',
    cardBg: '#FFF9EE',
    spriteFilter: 'sepia(0.16) saturate(1.1) brightness(0.95) contrast(1) hue-rotate(-5deg)',
    luminousFilter: 'sepia(0.12) saturate(1.14) brightness(1)',
    shadowColor: '#4A4352',
  },
  night: {
    id: 'night',
    label: 'Starlight',
    tagline: 'Quiet lantern glow',
    darkText: false,
    skyBg: '#1F3F60',
    scrim: 'rgba(8, 18, 36, 0.6)',
    cardBg: '#FBF5E9',
    spriteFilter: 'sepia(0) saturate(0.76) brightness(0.72) contrast(1.05) hue-rotate(8deg)',
    luminousFilter: 'sepia(0) saturate(1.12) brightness(1.02)',
    shadowColor: '#0E243B',
  },
};

export function normalizeSkyMood(val: unknown): SkyMood | null {
  if (val === 'dusk') return 'night';
  if (val === 'morning' || val === 'golden' || val === 'night') return val;
  return null;
}

export type VesselId =
  | 'bottle'
  | 'lantern'
  | 'boat'
  | 'starjar'
  | 'crane'
  | 'shoji'
  | 'shell'
  | 'sailboat'
  | 'teacup'
  | 'leaf'
  | 'duck'
  | 'moon';

export interface VesselMeta {
  id: VesselId;
  label: string;
  sprite: ImageSourcePropType;
  /** Fraction of empty padding below the sprite's opaque bottom edge (measured from PNG alpha). */
  bottomPad: number;
  /** Fraction of empty padding above the sprite's opaque top edge. */
  topPad: number;
  /** Visible width ratio near the waterline, used to size shadow & ripple rings. */
  baseW: number;
  /** Slight visual boost for lower-profile horizontal objects (still capped to cell bounds). */
  boost: number;
  /** Casts a warm golden reflection instead of a cool teal shadow. */
  glows?: boolean;
}

export const COVE_BG: Record<
  'wide' | 'tall',
  {
    aspect: number;
    horizon: number;
    sources: Record<SkyMood, ImageSourcePropType>;
  }
> = {
  wide: {
    aspect: 1376 / 768,
    horizon: 0.485,
    sources: {
      morning: require('../assets/cove-wide.jpg') as ImageSourcePropType,
      golden: require('../assets/cove-golden-wide.jpg') as ImageSourcePropType,
      night: require('../assets/cove-night-wide.jpg') as ImageSourcePropType,
    },
  },
  tall: {
    aspect: 768 / 1376,
    horizon: 0.375,
    sources: {
      morning: require('../assets/cove-tall.jpg') as ImageSourcePropType,
      golden: require('../assets/cove-golden-tall.jpg') as ImageSourcePropType,
      night: require('../assets/cove-night-tall.jpg') as ImageSourcePropType,
    },
  },
};

export const VESSEL_LIST: VesselMeta[] = [
  {
    id: 'bottle',
    label: 'Bottle',
    sprite: require('../assets/bottle.png') as ImageSourcePropType,
    bottomPad: 0.024,
    topPad: 0.024,
    baseW: 0.56,
    boost: 1.0,
  },
  {
    id: 'lantern',
    label: 'Lotus',
    sprite: require('../assets/lantern.png') as ImageSourcePropType,
    bottomPad: 0.166,
    topPad: 0.166,
    baseW: 0.72,
    boost: 1.14,
    glows: true,
  },
  {
    id: 'boat',
    label: 'Paper boat',
    sprite: require('../assets/boat.png') as ImageSourcePropType,
    bottomPad: 0.279,
    topPad: 0.279,
    baseW: 0.62,
    boost: 1.18,
  },
  {
    id: 'starjar',
    label: 'Star jar',
    sprite: require('../assets/starjar.png') as ImageSourcePropType,
    bottomPad: 0.037,
    topPad: 0.037,
    baseW: 0.55,
    boost: 1.0,
    glows: true,
  },
  {
    id: 'sailboat',
    label: 'Sailboat',
    sprite: require('../assets/sailboat.png') as ImageSourcePropType,
    bottomPad: 0.037,
    topPad: 0.037,
    baseW: 0.7,
    boost: 1.0,
  },
  {
    id: 'crane',
    label: 'Crane',
    sprite: require('../assets/crane.png') as ImageSourcePropType,
    bottomPad: 0.125,
    topPad: 0.128,
    baseW: 0.68,
    boost: 1.1,
  },
  {
    id: 'shoji',
    label: 'Lantern',
    sprite: require('../assets/shoji.png') as ImageSourcePropType,
    bottomPad: 0.059,
    topPad: 0.059,
    baseW: 0.74,
    boost: 1.0,
    glows: true,
  },
  {
    id: 'shell',
    label: 'Seashell',
    sprite: require('../assets/shell.png') as ImageSourcePropType,
    bottomPad: 0.047,
    topPad: 0.047,
    baseW: 0.7,
    boost: 1.02,
  },
  {
    id: 'teacup',
    label: 'Teacup',
    sprite: require('../assets/teacup.png') as ImageSourcePropType,
    bottomPad: 0.128,
    topPad: 0.125,
    baseW: 0.74,
    boost: 1.08,
  },
  {
    id: 'leaf',
    label: 'Leaf boat',
    sprite: require('../assets/leaf.png') as ImageSourcePropType,
    bottomPad: 0.041,
    topPad: 0.041,
    baseW: 0.7,
    boost: 1.02,
  },
  {
    id: 'duck',
    label: 'Duckling',
    sprite: require('../assets/duck.png') as ImageSourcePropType,
    bottomPad: 0.081,
    topPad: 0.081,
    baseW: 0.66,
    boost: 1.02,
  },
  {
    id: 'moon',
    label: 'Moon',
    sprite: require('../assets/moon.png') as ImageSourcePropType,
    bottomPad: 0.041,
    topPad: 0.041,
    baseW: 0.62,
    boost: 1.0,
    glows: true,
  },
];

export const VESSELS: Record<VesselId, VesselMeta> = Object.fromEntries(
  VESSEL_LIST.map((v) => [v.id, v])
) as Record<VesselId, VesselMeta>;

export interface KindMeta {
  key: NoteKind;
  label: string;
  subtitle: string;
  color: string;
  soft: string;
  defaultVessel: VesselId;
  titleHint: string;
  bodyHint: string;
}

export const KINDS: Record<NoteKind, KindMeta> = {
  wish: {
    key: 'wish',
    label: 'Wish',
    subtitle: 'Hope for it',
    color: colors.teal,
    soft: colors.tealSoft,
    defaultVessel: 'bottle',
    titleHint: 'A quiet wish…',
    bodyHint: 'Something you hope unfolds one day…',
  },
  joy: {
    key: 'joy',
    label: 'Joy',
    subtitle: 'Keep it close',
    color: colors.coral,
    soft: colors.peachSoft,
    defaultVessel: 'lantern',
    titleHint: 'A bright little moment…',
    bodyHint: 'What made today feel warm or alive?',
  },
  worry: {
    key: 'worry',
    label: 'Worry',
    subtitle: 'Let it go',
    color: colors.blue,
    soft: colors.blueSoft,
    defaultVessel: 'boat',
    titleHint: 'Something sitting heavy…',
    bodyHint: 'Set it gently on the water to drift away…',
  },
};

export const KIND_LIST: KindMeta[] = [KINDS.wish, KINDS.joy, KINDS.worry];

export const PROMPTS: Record<NoteKind, { title: string; body: string }[]> = {
  wish: [
    {
      title: 'A slow trip by the coast',
      body: 'I want one unhurried morning listening to waves with no alarm set and a book in my bag.',
    },
    {
      title: 'Finish what I started',
      body: 'Keep showing up for twenty quiet minutes a day until the thing in my head is finally real.',
    },
    {
      title: 'Learn to cook one comfort dish',
      body: 'Something warm and fragrant I can make from memory whenever a friend drops by.',
    },
    {
      title: 'More unhurried evenings',
      body: 'Close the screen earlier, step outside when the sky turns amber, and watch the day settle.',
    },
  ],
  joy: [
    {
      title: 'Sunlight across the floor',
      body: 'Stopped mid-afternoon just because the light hit the wall in the nicest golden rectangle.',
    },
    {
      title: 'A laugh I did not expect',
      body: 'Someone said something wonderfully silly today and it dissolved the whole serious mood.',
    },
    {
      title: 'The first cool breeze',
      body: 'Opened the window after a long stretch indoors and immediately felt lighter.',
    },
    {
      title: 'A kind message out of the blue',
      body: 'Just a short check-in from someone I care about, arriving right when I needed it.',
    },
  ],
  worry: [
    {
      title: 'Trying to do everything today',
      body: 'The world will not fall apart if three tasks wait calmly until tomorrow morning.',
    },
    {
      title: 'Replaying an old moment',
      body: 'I already learned what there was to learn from it. Time to let the river take the rest.',
    },
    {
      title: 'Measuring myself against others',
      body: 'Everyone is sailing on a different tide. My pace is allowed to look like my own.',
    },
    {
      title: 'Waiting on an uncertain answer',
      body: 'I have done my honest part. Carrying the suspense any tighter will not move the clock.',
    },
  ],
};

export const RELEASE_WHISPERS = [
  'Breathe out — drifted softly past the horizon.',
  'Carried gently into quiet water.',
  'Lighter now. The tide will hold it.',
  'Safe beyond the far hills.',
] as const;

export function isVesselId(val: unknown): val is VesselId {
  return typeof val === 'string' && Object.prototype.hasOwnProperty.call(VESSELS, val);
}

export function formatDate(ms: number): string {
  return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatAgo(ms: number): string {
  const diff = Math.max(0, Date.now() - ms);
  const mins = Math.floor(diff / 60_000);
  if (mins < 2) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(diff / 3_600_000);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.max(1, Math.round(diff / 86_400_000));
  return days === 1 ? 'yesterday' : `${days} days ago`;
}
