import React, {createContext, useContext} from 'react';

export type Palette = {
  dark: boolean;
  bg: string;
  bgTop: string;
  surface: string;
  border: string;
  text: string;
  textSoft: string;
  dim: string;
  accent: string;
  accentSoft: string;
  violet: string;
  warm: string;
  good: string;
  danger: string;
  dangerBg: string;
  primary: string;
  navBg: string;
  track: string;
  chipBg: string;
  bubbleMe: [string, string];
  onPrimary: string;
};

// Spectrum Agent OS obsidian-cyan dark HUD palette (matching the desktop app)
export const DARK: Palette = {
  dark: true,
  bg: '#050911',
  bgTop: '#0a1628',
  surface: 'rgba(10,20,35,0.92)',
  border: 'rgba(125,170,215,0.18)',
  text: '#e6eef8',
  textSoft: '#cbd5e1',
  dim: '#7c93b0',
  accent: '#38bdf8',
  accentSoft: 'rgba(56,189,248,0.16)',
  violet: '#a78bfa',
  warm: '#f59e0b',
  good: '#10b981',
  danger: '#fb7185',
  dangerBg: '#7f1d1d',
  primary: '#0284c7',
  navBg: 'rgba(8,16,28,0.96)',
  track: 'rgba(125,170,215,0.16)',
  chipBg: 'rgba(15,29,48,0.88)',
  bubbleMe: ['#0284c7', '#0ea5e9'],
  onPrimary: '#f8fafc',
};

export const LIGHT: Palette = {
  dark: false,
  bg: '#f1f5f9',
  bgTop: '#dbeafe',
  surface: '#ffffff',
  border: 'rgba(15,23,42,0.1)',
  text: '#0f172a',
  textSoft: '#1e293b',
  dim: '#566080',
  accent: '#0284c7',
  accentSoft: 'rgba(2,132,199,0.12)',
  violet: '#6d28d9',
  warm: '#b45309',
  good: '#047857',
  danger: '#e11d48',
  dangerBg: '#be123c',
  primary: '#0284c7',
  navBg: 'rgba(255,255,255,0.96)',
  track: 'rgba(15,23,42,0.1)',
  chipBg: 'rgba(255,255,255,0.85)',
  bubbleMe: ['#0284c7', '#0ea5e9'],
  onPrimary: '#ffffff',
};

export type ThemeMode = 'system' | 'light' | 'dark';
export const ThemeContext = createContext<Palette>(DARK);
export const useTheme = () => useContext(ThemeContext);
export const ThemeProvider = ({palette, children}: {palette: Palette; children: React.ReactNode}) => (
  <ThemeContext.Provider value={palette}>{children}</ThemeContext.Provider>
);
