'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemeColor = 'teal' | 'blue' | 'red' | 'pink' | 'purple' | 'orange' | 'green' | 'indigo' | 'cyan' | 'emerald' | 'rose' | 'violet' | 'sky' | 'slate';

interface ThemeStore {
  mode: 'light' | 'dark';
  accentColor: ThemeColor;
  toggleTheme: () => void;
  setTheme: (mode: 'light' | 'dark') => void;
  setAccentColor: (color: ThemeColor) => void;
}

export const THEME_COLORS: Record<ThemeColor, { label: string; main: string; light: string; dark: string }> = {
  teal:    { label: 'Teal',    main: '#007F78', light: '#55D6C2', dark: '#00534F' },
  blue:    { label: 'Bleu',    main: '#1976D2', light: '#42A5F5', dark: '#1565C0' },
  red:     { label: 'Rouge',   main: '#D32F2F', light: '#EF5350', dark: '#C62828' },
  pink:    { label: 'Rose',    main: '#C2185B', light: '#EC407A', dark: '#AD1457' },
  purple:  { label: 'Violet',  main: '#7B1FA2', light: '#AB47BC', dark: '#6A1B9A' },
  orange:  { label: 'Orange',  main: '#E65100', light: '#FF9800', dark: '#BF360C' },
  green:   { label: 'Vert',    main: '#2E7D32', light: '#66BB6A', dark: '#1B5E20' },
  indigo:  { label: 'Indigo',  main: '#303F9F', light: '#5C6BC0', dark: '#283593' },
  cyan:    { label: 'Cyan',    main: '#00838F', light: '#26C6DA', dark: '#006064' },
  emerald: { label: 'Émeraude', main: '#10B981', light: '#34D399', dark: '#047857' },
  rose:    { label: 'Rose vif', main: '#F43F5E', light: '#FB7185', dark: '#BE123C' },
  violet:  { label: 'Violet clair', main: '#8B5CF6', light: '#A78BFA', dark: '#6D28D9' },
  sky:     { label: 'Ciel',    main: '#0EA5E9', light: '#38BDF8', dark: '#0369A1' },
  slate:   { label: 'Ardoise', main: '#64748B', light: '#94A3B8', dark: '#334155' },
};

export const useThemeStore = create<ThemeStore>()(
  persist(
    (set) => ({
      mode: 'light',
      accentColor: 'teal',
      toggleTheme: () => set((state) => ({ mode: state.mode === 'light' ? 'dark' : 'light' })),
      setTheme: (mode) => set({ mode }),
      setAccentColor: (accentColor) => set({ accentColor }),
    }),
    { name: 'sc-theme' }
  )
);