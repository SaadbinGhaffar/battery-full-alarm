/**
 * Jelly design tokens: glossy candy colors on a deep berry night, one round
 * typeface, generous radii. Every visual value lives here.
 */

/**
 * The jelly materials. `light → base → deep` is the body gradient, `glow` the
 * colored light it casts, and `ink` the text color that stays readable on it.
 */
export const jellies = {
  mango: { light: '#FFD977', base: '#FF9F38', deep: '#F0601E', glow: 'rgba(255, 140, 40, 0.45)', ink: '#431300' },
  berry: { light: '#FFB0C8', base: '#FF5E8E', deep: '#D42263', glow: 'rgba(255, 70, 125, 0.45)', ink: '#42001B' },
  lime: { light: '#D6FF9C', base: '#66E27A', deep: '#15A260', glow: 'rgba(80, 225, 120, 0.4)', ink: '#04351B' },
  blueberry: { light: '#AEEBFF', base: '#4FBEFF', deep: '#2870EA', glow: 'rgba(70, 170, 255, 0.45)', ink: '#04224A' },
  grape: { light: '#E2C4FF', base: '#AE80FF', deep: '#6E3BE0', glow: 'rgba(160, 110, 255, 0.45)', ink: '#1D0650' },
  smoke: { light: '#6A539E', base: '#4B377A', deep: '#35245C', glow: 'rgba(10, 2, 30, 0.35)', ink: '#FFFFFF' },
};

/** Semantic aliases for states. */
export const states = { good: 'lime', bad: 'berry', off: 'smoke' };

export const colors = {
  night: '#150730',
  sheet: '#22104A',
  card: 'rgba(255, 255, 255, 0.09)',
  cardPressed: 'rgba(255, 255, 255, 0.16)',
  cardEdge: 'rgba(255, 255, 255, 0.16)',
  well: 'rgba(8, 0, 28, 0.38)', // sunken areas
  line: 'rgba(255, 255, 255, 0.1)',

  text: '#FFFFFF',
  textDim: '#DCCFF5',
  textMuted: '#B7A5DA',

  good: '#7FF092',
  bad: '#FF8BAC',
  warm: '#FFC061',
};

/**
 * Selectable flavors (Settings → Flavor). Each sets the main jelly (tank,
 * buttons, selections) and the backdrop. Keys are stored in the user's settings.
 */
export const flavors = {
  sunset: { label: 'Mango', jelly: 'mango', sky: ['#1B0A3D', '#4A1458', '#8A2A4E'] },
  vapor: { label: 'Berry', jelly: 'berry', sky: ['#17083A', '#471060', '#8C1F6B'] },
  midnight: { label: 'Blueberry', jelly: 'blueberry', sky: ['#0A0A35', '#15306E', '#1C6393'] },
  toxic: { label: 'Lime', jelly: 'lime', sky: ['#07152F', '#0D4150', '#1A7358'] },
};

export const fonts = {
  regular: 'Fredoka_400Regular',
  medium: 'Fredoka_500Medium',
  semibold: 'Fredoka_600SemiBold',
  bold: 'Fredoka_700Bold',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 14, md: 20, lg: 28, xl: 36, pill: 999 };

const text = (fontFamily, fontSize, lineHeight) => ({ fontFamily, fontSize, lineHeight, includeFontPadding: false });

export const type = {
  hero: text(fonts.bold, 68, 76),
  display: text(fonts.bold, 34, 40),
  title: text(fonts.semibold, 24, 30),
  heading: text(fonts.semibold, 19, 24),
  body: text(fonts.medium, 17, 23),
  small: text(fonts.regular, 15, 20),
  label: text(fonts.medium, 13, 17),
};

const rgba = (hex, alpha) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')}, ${alpha})`;

/**
 * The jelly body. Like real gel it's brightest where light enters (the top edge)
 * and where it gathers after passing through (the bottom), darker in between.
 *
 * No blurred `boxShadow` here or anywhere near an animation: Android redraws the
 * blur on every frame, and a screen of them took 57 ms a frame instead of 10.
 * Gradients and `elevation` cost next to nothing.
 */
export function jellySurface(name, { glow = true } = {}) {
  const j = jellies[name];
  return {
    backgroundColor: j.base,
    backgroundImage: [
      `radial-gradient(ellipse 75% 70% at 50% 112%, ${rgba(j.light, 0.95)} 0%, ${rgba(j.light, 0)} 100%)`,
      `linear-gradient(180deg, ${j.light} 0%, ${j.base} 26%, ${rgba(j.deep, 0.75)} 74%, ${j.base} 100%)`,
    ].join(', '),
    borderWidth: 1.5,
    borderColor: rgba(j.light, 0.6),
    ...(glow && { elevation: 9, shadowColor: j.base }),
  };
}

/** Clear jelly: cards and anything switched off. */
export const glassSurface = {
  backgroundColor: 'rgba(255, 255, 255, 0.05)',
  backgroundImage: 'linear-gradient(180deg, rgba(255, 255, 255, 0.13) 0%, rgba(255, 255, 255, 0.03) 45%, rgba(255, 255, 255, 0.09) 100%)',
  borderWidth: 1,
  borderColor: 'rgba(255, 255, 255, 0.17)',
};

/** A dip in the surface: tracks and empty slots. */
export const wellSurface = {
  backgroundColor: colors.well,
  borderWidth: 1,
  borderColor: 'rgba(0, 0, 0, 0.22)',
  borderBottomColor: 'rgba(255, 255, 255, 0.14)',
};
