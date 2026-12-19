export type StudioTheme =
  | 'neon_noir'
  | 'daylight'
  | 'aurora_slate'
  | 'dw8000_vintage'
  | 'nocturne_brass';

export function isStudioTheme(value: unknown): value is StudioTheme {
  return value === 'neon_noir'
    || value === 'daylight'
    || value === 'aurora_slate'
    || value === 'dw8000_vintage'
    || value === 'nocturne_brass';
}

export const STUDIO_THEME_OPTIONS: Array<{ id: StudioTheme; label: string; icon: string }> = [
  { id: 'neon_noir', label: 'NEON NOIR', icon: 'moon-outline' },
  { id: 'daylight', label: 'DAYLIGHT', icon: 'sunny-outline' },
  { id: 'aurora_slate', label: 'AURORA SLATE', icon: 'color-palette-outline' },
  { id: 'dw8000_vintage', label: 'DW-8000 VINTAGE', icon: 'radio-outline' },
  { id: 'nocturne_brass', label: 'NOCTURNE BRASS', icon: 'musical-notes-outline' },
];

const light = {
    text: '#292033',
    tint: '#c9165e',
    background: '#f1edf4',
    foreground: '#292033',
    card: '#fffafd',
    cardForeground: '#292033',
    primary: '#c9165e',
    primaryForeground: '#ffffff',
    secondary: '#087964',
    secondaryForeground: '#ffffff',
    muted: '#f0eaf3',
    mutedForeground: '#756b7d',
    accent: '#f7e1eb',
    accentForeground: '#292033',
    destructive: '#bd3546',
    destructiveForeground: '#ffffff',
    border: '#d7cbdc',
    input: '#d7cbdc',
};

const dark = {
    text: '#e8e0f0',
    tint: '#ff2d78',
    background: '#0a0a12',
    foreground: '#e8e0f0',
    card: '#141422',
    cardForeground: '#e8e0f0',
    primary: '#ff2d78',
    primaryForeground: '#1a0010',
    secondary: '#00ffcc',
    secondaryForeground: '#07130f',
    muted: '#1e1e30',
    mutedForeground: '#b7afc5',
    accent: '#302840',
    accentForeground: '#e8e0f0',
    destructive: '#ff5c6c',
    destructiveForeground: '#1a0000',
    border: '#393148',
    input: '#393148',
};

const auroraSlate = {
  text: '#e2eaf2',
  tint: '#76d8d1',
  background: '#0e1821',
  foreground: '#e2eaf2',
  card: '#172632',
  cardForeground: '#e2eaf2',
  primary: '#76d8d1',
  primaryForeground: '#09201f',
  secondary: '#a5b7fa',
  secondaryForeground: '#11182b',
  muted: '#20333f',
  mutedForeground: '#a1b5c2',
  accent: '#29434a',
  accentForeground: '#e2eaf2',
  destructive: '#ff7188',
  destructiveForeground: '#2a0b13',
  border: '#38505b',
  input: '#38505b',
};

const dw8000Vintage = {
  text: '#f2e9d2',
  tint: '#edaa53',
  background: '#211b17',
  foreground: '#f2e9d2',
  card: '#30271f',
  cardForeground: '#f2e9d2',
  primary: '#edaa53',
  primaryForeground: '#25170a',
  secondary: '#9fc27a',
  secondaryForeground: '#17210e',
  muted: '#3a3027',
  mutedForeground: '#c7b99e',
  accent: '#4d3c29',
  accentForeground: '#f2e9d2',
  destructive: '#e96e63',
  destructiveForeground: '#280f0d',
  border: '#66513a',
  input: '#66513a',
};

const nocturneBrass = {
  text: '#efe5de',
  tint: '#d9aa72',
  background: '#1c151a',
  foreground: '#efe5de',
  card: '#2b2028',
  cardForeground: '#efe5de',
  primary: '#d9aa72',
  primaryForeground: '#24190f',
  secondary: '#cc8ba8',
  secondaryForeground: '#27111c',
  muted: '#3b2c37',
  mutedForeground: '#c0aab7',
  accent: '#513746',
  accentForeground: '#efe5de',
  destructive: '#f16f75',
  destructiveForeground: '#2b1012',
  border: '#5a4351',
  input: '#5a4351',
};

const colors = {
  light,
  dark,
  themes: {
    neon_noir: dark,
    daylight: light,
    aurora_slate: auroraSlate,
    dw8000_vintage: dw8000Vintage,
    nocturne_brass: nocturneBrass,
  } satisfies Record<StudioTheme, typeof dark>,
  radius: 10,
};

export default colors;
