import React, {createContext, useContext} from 'react';

export type Palette = {
  dark: boolean; bg: string; bgTop: string; surface: string; border: string; text: string; textSoft: string;
  dim: string; accent: string; accentSoft: string; violet: string; warm: string; good: string; danger: string;
  dangerBg: string; primary: string; navBg: string; track: string; chipBg: string; bubbleMe: [string, string];
  onPrimary: string;
};

export const DARK: Palette = {
  dark: true, bg: '#070a14', bgTop: '#1c2152', surface: 'rgba(255,255,255,0.07)', border: 'rgba(255,255,255,0.11)',
  text: '#eef2ff', textSoft: '#dbe4ff', dim: '#9aa4c0', accent: '#67e8f9', accentSoft: 'rgba(103,232,249,0.14)',
  violet: '#a78bfa', warm: '#fbbf24', good: '#34d399', danger: '#fca5a5', dangerBg: '#7f1d1d', primary: '#6366f1',
  navBg: 'rgba(16,20,44,0.92)', track: 'rgba(255,255,255,0.12)', chipBg: 'rgba(255,255,255,0.04)',
  bubbleMe: ['#6366f1', '#7c3aed'], onPrimary: '#ffffff',
};

export const LIGHT: Palette = {
  dark: false, bg: '#f3f5ff', bgTop: '#dbe3ff', surface: '#ffffff', border: 'rgba(15,23,42,0.09)',
  text: '#0f172a', textSoft: '#1e293b', dim: '#566080', accent: '#0e7490', accentSoft: 'rgba(14,116,144,0.12)',
  violet: '#6d28d9', warm: '#b45309', good: '#047857', danger: '#b91c1c', dangerBg: '#b91c1c', primary: '#4f46e5',
  navBg: 'rgba(255,255,255,0.95)', track: 'rgba(15,23,42,0.1)', chipBg: 'rgba(255,255,255,0.7)',
  bubbleMe: ['#6366f1', '#7c3aed'], onPrimary: '#ffffff',
};

export type ThemeMode = 'system' | 'light' | 'dark';
export const ThemeContext = createContext<Palette>(DARK);
export const useTheme = () => useContext(ThemeContext);
export const ThemeProvider = ({palette, children}: {palette: Palette; children: React.ReactNode}) => (
  <ThemeContext.Provider value={palette}>{children}</ThemeContext.Provider>
);
