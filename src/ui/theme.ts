import { createContext, use } from 'react';
import type { TextStyle } from 'react-native';

const light = {
  isDark: false,
  ink: '#16213D',
  back: '#FFFFFF',
  primary: '#2546CF',
  onPrimary: '#FFFFFF',
  error: '#B3261E',
  dim: '#55607D',
  line: '#D9DFEC',
  soft: '#F0F3FA',
  tint: '#E4E9FF',
  onTint: '#1D37A6',
  good: '#1D7A50',
  warm: '#FFF0C9',
  track: '#DFE5F1',
  fieldBorder: '#8791AB',
  /** One sky for each mood. */
  skies: ['linear-gradient(180deg, #39478A 0%, #E6A6A4 100%)', 'linear-gradient(180deg, #62B8EA 0%, #D3EDF8 100%)', 'linear-gradient(180deg, #FFB52B 0%, #FF9166 100%)'],
  onSkies: ['#FFFFFF', '#10203F', '#2A1408'],
  pill: '#FFFFFFD1',
  onPill: '#16213D',
  figure: '#2A3553',
  moving: '#E2502F',
  machine: '#97A1BB',
  muscle: ['#CBD8F7', '#1734B0'],
  bodyRest: '#ECEEF5',
  bodyShade: [0.52, 0.54, 0.7],
  bodyRim: [0.8, 0.88, 1],
};

export type Colours = typeof light;

const dark: Colours = {
  isDark: true,
  ink: '#EEF1FB',
  back: '#141B33',
  primary: '#9DB1FF',
  onPrimary: '#10183A',
  error: '#FFB4AB',
  dim: '#A9B3D2',
  line: '#2D3759',
  soft: '#1D2644',
  tint: '#27336A',
  onTint: '#DFE5FF',
  good: '#6FD3A3',
  warm: '#46391A',
  track: '#303B61',
  fieldBorder: '#6D79A4',
  skies: ['linear-gradient(180deg, #141A40 0%, #4C3A68 100%)', 'linear-gradient(180deg, #0F1A44 0%, #2C4384 100%)', 'linear-gradient(180deg, #2A1B4A 0%, #8A4A55 100%)'],
  onSkies: ['#FFFFFF', '#FFFFFF', '#FFFFFF'],
  pill: '#0A0F2899',
  onPill: '#FFFFFF',
  figure: '#C9D2EE',
  moving: '#FF8A66',
  machine: '#5E6A92',
  muscle: ['#33406B', '#A9BAFF'],
  bodyRest: '#4B5678',
  bodyShade: [0.34, 0.36, 0.55],
  bodyRim: [0.35, 0.45, 0.9],
};

export const themes = { light, dark };
export const ThemeContext = createContext<Colours>(light);
export const useColours = () => use(ThemeContext);

/** The colours of the buildings, in the order of the project form. The number is saved with the project. */
export const PROJECT_COLOURS = ['#2F9E6E', '#E5533A', '#3D63DD', '#E0A00C', '#9A55C4', '#0F94A6', '#D9487F', '#6F7D99'];
export const projectColour = (number: number) => PROJECT_COLOURS[number % PROJECT_COLOURS.length];

/** The colour of a new level, in light and in dark. */
export const GOLD = '#FFB52B';
export const ON_GOLD = '#2A1B00';
export const SHADE = 'rgba(9, 14, 34, 0.55)';

/** The space between the content and the side of the screen. */
export const EDGE = 18;

const title = (fontSize: number, lineHeight: number): TextStyle => ({
  fontFamily: 'Unbounded-SemiBold',
  fontSize,
  lineHeight,
  letterSpacing: -0.02 * fontSize,
});
const body = (weight: 'Regular' | 'SemiBold' | 'Bold', fontSize: number, lineHeight: number): TextStyle => ({
  fontFamily: `Figtree-${weight}`,
  fontSize,
  lineHeight,
});

export const type = {
  huge: title(36, 42),
  h1: title(24, 28),
  h2: title(20, 25),
  h3: title(17, 22),
  number: title(15, 21),
  body: body('Regular', 16, 23),
  strong: body('SemiBold', 16, 23),
  button: body('Bold', 16, 21),
  small: body('Regular', 14, 20),
  label: body('SemiBold', 13, 17),
} satisfies Record<string, TextStyle>;
