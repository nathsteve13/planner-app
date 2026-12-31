import { createContext, use } from 'react';
import type { TextStyle } from 'react-native';

/** Black and white, like paper. Only the 3D pictures and the rewards have colour. */
const light = {
  isDark: false,
  ink: '#1F1F1E',
  back: '#FFFFFF',
  primary: '#1F1F1E',
  onPrimary: '#FFFFFF',
  error: '#B3261E',
  dim: '#6B6A66',
  line: '#E6E5E2',
  soft: '#F7F6F4',
  tint: '#ECEBE8',
  onTint: '#1F1F1E',
  good: '#1F1F1E',
  warm: '#F1F0ED',
  track: '#E6E5E2',
  fieldBorder: '#8F8E89',
  /** One sky for each mood. */
  skies: ['linear-gradient(180deg, #39478A 0%, #E6A6A4 100%)', 'linear-gradient(180deg, #62B8EA 0%, #D3EDF8 100%)', 'linear-gradient(180deg, #FFB52B 0%, #FF9166 100%)'],
  onSkies: ['#FFFFFF', '#1F1F1E', '#2A1408'],
  pill: '#FFFFFFD1',
  onPill: '#1F1F1E',
  figure: '#B4B2AC',
  moving: '#1F1F1E',
  machine: '#D3D1CB',
  muscle: ['#CBD8F7', '#1734B0'],
  bodyRest: '#ECEEF5',
  bodyShade: [0.52, 0.54, 0.7],
  bodyRim: [0.8, 0.88, 1],
};

export type Colours = typeof light;

const dark: Colours = {
  isDark: true,
  ink: '#EDEDEC',
  back: '#191919',
  primary: '#EDEDEC',
  onPrimary: '#191919',
  error: '#FFB4AB',
  dim: '#A5A4A0',
  line: '#333332',
  soft: '#232322',
  tint: '#343433',
  onTint: '#EDEDEC',
  good: '#EDEDEC',
  warm: '#2D2D2C',
  track: '#3A3A39',
  fieldBorder: '#7F7E7A',
  skies: ['linear-gradient(180deg, #141A40 0%, #4C3A68 100%)', 'linear-gradient(180deg, #0F1A44 0%, #2C4384 100%)', 'linear-gradient(180deg, #2A1B4A 0%, #8A4A55 100%)'],
  onSkies: ['#FFFFFF', '#FFFFFF', '#FFFFFF'],
  pill: '#191919B3',
  onPill: '#FFFFFF',
  figure: '#74736F',
  moving: '#FFFFFF',
  machine: '#4A4A48',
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
export const SHADE = 'rgba(0, 0, 0, 0.5)';

/** The space between the content and the side of the screen. */
export const EDGE = 18;

const title = (fontSize: number, lineHeight: number): TextStyle => ({
  fontFamily: 'Figtree-Bold',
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
  huge: title(40, 46),
  h1: title(28, 34),
  h2: title(22, 28),
  h3: title(19, 24),
  number: title(17, 22),
  body: body('Regular', 16, 23),
  strong: body('SemiBold', 16, 23),
  button: body('Bold', 16, 21),
  small: body('Regular', 14, 20),
  label: body('SemiBold', 13, 17),
} satisfies Record<string, TextStyle>;
