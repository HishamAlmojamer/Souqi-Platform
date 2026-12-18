export type ThemeMode = 'light' | 'dark' | 'blackGold';

export type ThemeColors = {
  obsidian: string;
  obsidianSoft: string;
  obsidianDeep: string;
  gold: string;
  goldDeep: string;
  goldLight: string;
  stone: string;
  ink: string;
  inkSoft: string;
  green: string;
  greenDark: string;
  greenLight: string;
  cream: string;
  paper: string;
  line: string;
  muted: string;
  amber: string;
  amberLight: string;
  blue: string;
  blueLight: string;
  red: string;
  redLight: string;
  mint: string;
  highlight: string;
  clay: string;

  navy: string;
  navySoft: string;
  navyLight: string;
  navyLightest: string;
  navyAccent: string;
  navyHighlight: string;

  primary: string;
  primaryDark: string;
  primarySoft: string;
  accent: string;
  accentDark: string;
  accentSoft: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textSoft: string;
  textMuted: string;
  border: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  onDark: string;

  navyBackground: string;
  navyCard: string;
  navyBorder: string;

  // semantic aliases used by screens
  pageBg: string;
  heroBg: string;
  heroText: string;
  heroMuted: string;
  cardBg: string;
  cardBorder: string;
  inputBg: string;
  inputBorder: string;
  buttonPrimaryBg: string;
  buttonPrimaryText: string;
  buttonSecondaryBg: string;
  buttonSecondaryText: string;
  sheen: string;
};

export const lightColors: ThemeColors = {
  // Fresh, clear teal + ocean palette with warm highlights
  obsidian: '#123B46',
  obsidianSoft: '#1D5A66',
  obsidianDeep: '#0B2D35',
  gold: '#1FAE9A',
  goldDeep: '#148577',
  goldLight: '#E6F8F5',
  stone: '#EDF5F7',
  ink: '#16343F',
  inkSoft: '#3F626D',
  green: '#1E9D6A',
  greenDark: '#167A52',
  greenLight: '#EAF8F1',
  cream: '#F2F8FA',
  paper: '#FFFFFF',
  line: '#D5E6EA',
  muted: '#5F7E87',
  amber: '#F59A3A',
  amberLight: '#FFF4E5',
  blue: '#3A8DDE',
  blueLight: '#EDF5FF',
  red: '#E25C5C',
  redLight: '#FDECEC',
  mint: '#ECF9F7',
  highlight: '#8FE3D6',
  clay: '#4F808B',

  navy: '#1D5A66',
  navySoft: '#3A7482',
  navyLight: '#7FAAB5',
  navyLightest: '#E5F1F4',
  navyAccent: '#2AA7C0',
  navyHighlight: '#BFEAF2',

  primary: '#FFFFFF',
  primaryDark: '#F7FBFC',
  primarySoft: '#F1FAF9',
  accent: '#1FAE9A',
  accentDark: '#147A6D',
  accentSoft: '#E6F8F5',
  surface: '#FFFFFF',
  surfaceAlt: '#F6FBFC',
  text: '#16343F',
  textSoft: '#3F626D',
  textMuted: '#5F7E87',
  border: '#D0E3E7',
  success: '#1E9D6A',
  warning: '#F59A3A',
  danger: '#E25C5C',
  info: '#3A8DDE',
  onDark: '#F7FCFD',

  navyBackground: '#F2F8FA',
  navyCard: '#FFFFFF',
  navyBorder: '#D0E3E7',

  pageBg: '#F1F8FA',
  heroBg: '#E8F4F6',
  heroText: '#123B46',
  heroMuted: '#3F6671',
  cardBg: '#FFFFFF',
  cardBorder: '#D2E5E9',
  inputBg: '#FCFEFF',
  inputBorder: '#BBD5DC',
  buttonPrimaryBg: '#168A7D',
  buttonPrimaryText: '#FFFFFF',
  buttonSecondaryBg: '#EEF8F7',
  buttonSecondaryText: '#147A6D',
  sheen: '#FFFFFF',
};

// Night mode: deep teal-black + luminous mint
export const darkColors: ThemeColors = {
  obsidian: '#08181C',
  obsidianSoft: '#10282E',
  obsidianDeep: '#040D10',
  gold: '#59D6C5',
  goldDeep: '#8BEBDD',
  goldLight: '#153633',
  stone: '#112327',
  ink: '#ECFAF8',
  inkSoft: '#C9E7E2',
  green: '#6AD4A4',
  greenDark: '#8BE0B8',
  greenLight: '#132A24',
  cream: '#091417',
  paper: '#112124',
  line: '#2B5C65',
  muted: '#A8CDCA',
  amber: '#F2B56F',
  amberLight: '#2B1D10',
  blue: '#7CC6FF',
  blueLight: '#12283A',
  red: '#F08C82',
  redLight: '#2D1615',
  mint: '#102322',
  highlight: '#A8FFF0',
  clay: '#59D6C5',

  navy: '#59D6C5',
  navySoft: '#8BEBDD',
  navyLight: '#C8FFF6',
  navyLightest: '#153633',
  navyAccent: '#59D6C5',
  navyHighlight: '#A8FFF0',

  primary: '#091417',
  primaryDark: '#050D10',
  primarySoft: '#13272C',
  accent: '#59D6C5',
  accentDark: '#8BEBDD',
  accentSoft: '#122D2E',
  surface: '#112124',
  surfaceAlt: '#0D1C20',
  text: '#EEFAF8',
  textSoft: '#CDEAE6',
  textMuted: '#A7CCCA',
  border: '#2F666F',
  success: '#6AD4A4',
  warning: '#F2B56F',
  danger: '#F08C82',
  info: '#7CC6FF',
  onDark: '#EEFAF8',

  navyBackground: '#091417',
  navyCard: '#112124',
  navyBorder: '#2F666F',

  pageBg: '#071315',
  heroBg: '#0B1C20',
  heroText: '#F2FFFD',
  heroMuted: '#CBEAE6',
  cardBg: '#112124',
  cardBorder: '#36727C',
  inputBg: '#0D1C20',
  inputBorder: '#3A7C86',
  buttonPrimaryBg: '#40C9B6',
  buttonPrimaryText: '#06201D',
  buttonSecondaryBg: '#152B2F',
  buttonSecondaryText: '#8BEBDD',
  sheen: '#D6FFF8',
};

// Signature theme: deep black with warm, high-contrast gold accents.
export const blackGoldColors: ThemeColors = {
  obsidian: '#1A1306',
  obsidianSoft: '#3A2C12',
  obsidianDeep: '#0B0906',
  gold: '#D9A441',
  goldDeep: '#F0C66A',
  goldLight: '#3A2A10',
  stone: '#1B160D',
  ink: '#F7EFD8',
  inkSoft: '#D9CDB4',
  green: '#7FD1A3',
  greenDark: '#A7E5BF',
  greenLight: '#15271C',
  cream: '#0B0906',
  paper: '#141109',
  line: '#3A2C15',
  muted: '#B7A98C',
  amber: '#F0B65A',
  amberLight: '#2C1F0C',
  blue: '#8FC7F0',
  blueLight: '#14202B',
  red: '#F08A7A',
  redLight: '#2B1512',
  mint: '#16150D',
  highlight: '#FFD980',
  clay: '#B9914A',

  navy: '#D9A441',
  navySoft: '#F0C66A',
  navyLight: '#FFE7AC',
  navyLightest: '#3A2A10',
  navyAccent: '#D9A441',
  navyHighlight: '#FFD980',

  primary: '#0B0906',
  primaryDark: '#060503',
  primarySoft: '#171208',
  accent: '#D9A441',
  accentDark: '#F0C66A',
  accentSoft: '#2A200E',
  surface: '#141109',
  surfaceAlt: '#0F0C07',
  text: '#F7EFD8',
  textSoft: '#D9CDB4',
  textMuted: '#B7A98C',
  border: '#4A3A1E',
  success: '#7FD1A3',
  warning: '#F0B65A',
  danger: '#F08A7A',
  info: '#8FC7F0',
  onDark: '#FFF4D6',

  navyBackground: '#0B0906',
  navyCard: '#141109',
  navyBorder: '#4A3A1E',

  pageBg: '#080704',
  heroBg: '#0B0906',
  heroText: '#FFF4D6',
  heroMuted: '#D6C6A4',
  cardBg: '#141109',
  cardBorder: '#4A3A1E',
  inputBg: '#0F0C07',
  inputBorder: '#5A4724',
  buttonPrimaryBg: '#D9A441',
  buttonPrimaryText: '#1A1306',
  buttonSecondaryBg: '#2A200E',
  buttonSecondaryText: '#F0C66A',
  sheen: '#FFF3D0',
};

export const themePalettes: Record<ThemeMode, ThemeColors> = {
  light: lightColors,
  dark: darkColors,
  blackGold: blackGoldColors,
};

// Mutable singleton so existing `import { colors }` consumers see theme updates when
// they read properties during render. (Module-scope StyleSheet.create values remain static.)
export const colors: ThemeColors = { ...lightColors };

export function applyThemeColors(mode: ThemeMode) {
  const next = themePalettes[mode];
  (Object.keys(next) as (keyof ThemeColors)[]).forEach((key) => {
    colors[key] = next[key];
  });
}

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radii = {
  sm: 10,
  md: 14,
  lg: 20,
  pill: 999,
} as const;

export const shadows = {
  soft: {
    shadowColor: '#0F3A42',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 4,
  },
  header: {
    shadowColor: '#0F3A42',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 4,
  },
  gold: {
    shadowColor: '#1FAE9A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 6,
  },
} as const;

export function withAlpha(hex: string, alpha: number) {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.split('').map((char) => char + char).join('') : value;
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export type GradientStops = [string, string, ...string[]];

export const gradients: Record<ThemeMode, Record<string, GradientStops>> = {
  light: {
    page: ['#F7FCFD', '#EDF6F8', '#E6F2F4'],
    hero: ['#123B46', '#1A5A66', '#22806F'],
    heroSoft: ['#EAF7F6', '#F3FAFC', '#F8FCFD'],
    card: ['#FFFFFF', '#F7FCFC'],
    accent: ['#1FAE9A', '#3A8DDE'],
    accentWarm: ['#1FAE9A', '#7AD9A8'],
    cta: ['#123B46', '#1C6A72', '#1A8A7A'],
    redSoft: ['#FFF1EE', '#FFE7E2'],
  },
  dark: {
    page: ['#071315', '#0B1B1F', '#10262A'],
    hero: ['#08181C', '#12343A', '#165A56'],
    heroSoft: ['#0D1F23', '#11272B', '#132E31'],
    card: ['#132628', '#102124'],
    accent: ['#40C9B6', '#5AA9E6'],
    accentWarm: ['#40C9B6', '#7AD9A8'],
    cta: ['#0A1E22', '#123A40', '#16645C'],
    redSoft: ['#2D1513', '#3A1A17'],
  },
  blackGold: {
    page: ['#080704', '#0B0906', '#141005'],
    hero: ['#070603', '#171005', '#3A2A0E'],
    heroSoft: ['#100C06', '#181207', '#1F1709'],
    card: ['#171208', '#100D07'],
    accent: ['#D9A441', '#F0C66A'],
    accentWarm: ['#D9A441', '#FFD980'],
    cta: ['#0B0906', '#241904', '#4A340D'],
    redSoft: ['#2B1512', '#3A1C16'],
  },
};
