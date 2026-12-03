'use client';

import { THEME_COLORS, type ThemeColor } from '@/stores/themeStore';
import { alpha, createTheme, type ThemeOptions } from '@mui/material/styles';

const surfaceShadow = '0 8px 32px -20px rgba(24, 43, 40, .16)';
const floatingShadow = '0 20px 60px -16px rgba(24, 43, 40, .22)';

const commonTheme: ThemeOptions = {
  typography: {
    fontFamily: 'var(--font-manrope), "Trebuchet MS", sans-serif',
    h1: { fontWeight: 800, fontSize: '2.6rem', letterSpacing: '-.05em', lineHeight: 1.15 },
    h2: { fontWeight: 800, fontSize: '2.1rem', letterSpacing: '-.045em', lineHeight: 1.2 },
    h3: { fontWeight: 750, fontSize: '1.75rem', letterSpacing: '-.04em' },
    h4: { fontWeight: 750, fontSize: '1.5rem', letterSpacing: '-.035em' },
    h5: { fontWeight: 750, fontSize: '1.2rem', letterSpacing: '-.03em' },
    h6: { fontWeight: 750, fontSize: '1rem', letterSpacing: '-.02em' },
    subtitle1: { fontWeight: 650, fontSize: '.94rem' },
    subtitle2: { fontWeight: 650, fontSize: '.82rem' },
    body1: { fontSize: '.9rem', lineHeight: 1.65 },
    body2: { fontSize: '.82rem', lineHeight: 1.65 },
    caption: { fontSize: '.72rem', lineHeight: 1.6 },
    overline: { fontWeight: 750, letterSpacing: '.13em', fontSize: '.62rem' },
    button: { textTransform: 'none', fontWeight: 700, fontSize: '.8rem', letterSpacing: '-.01em' },
  },
  shape: { borderRadius: 4 },
  components: {
    MuiCssBaseline: {
      styleOverrides: (theme) => ({
        body: {
          '--workspace-bg': theme.palette.background.default,
          '--workspace-paper': theme.palette.background.paper,
          '--workspace-ink': theme.palette.text.primary,
          '--workspace-muted': theme.palette.text.secondary,
          '--workspace-soft': alpha(theme.palette.text.primary, .045),
          '--workspace-accent': theme.palette.primary.main,
          '--workspace-accent-deep': theme.palette.primary.dark,
          '--workspace-tint': alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? .18 : .14),
          colorScheme: theme.palette.mode,
        },
      }),
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          padding: '9px 17px',
          flexShrink: 0,
          transition: 'background-color .2s ease, box-shadow .2s ease, transform .2s ease',
          '&:hover': { transform: 'translateY(-1px)' },
          '&:active': { transform: 'translateY(0)' },
          '&.Mui-focusVisible': { boxShadow: '0 0 0 4px var(--workspace-tint)' },
        },
        sizeSmall: { padding: '6px 12px' },
        sizeLarge: { padding: '12px 22px' },
        contained: { boxShadow: 'none', '&:hover': { boxShadow: surfaceShadow } },
      },
    },
    MuiIconButton: { styleOverrides: { root: { borderRadius: 10 } } },
    MuiCard: {
      styleOverrides: {
        root: { '&&': { borderRadius: 20, border: 'none', boxShadow: surfaceShadow, backgroundImage: 'none' } },
      },
    },
    MuiCardContent: {
      styleOverrides: {
        root: { padding: 24, '&:last-child': { paddingBottom: 24 }, '@media (max-width: 600px)': { padding: 18, '&:last-child': { paddingBottom: 18 } } },
      },
    },
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none', border: 'none' }, rounded: { borderRadius: 16 } } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: ({ theme }) => ({
          borderRadius: 10,
          backgroundColor: alpha(theme.palette.text.primary, .045),
          '&.Mui-focused': { boxShadow: `0 0 0 3px ${alpha(theme.palette.primary.main, .15)}` },
          '& fieldset': { border: 'none' },
        }),
        notchedOutline: { border: 'none' },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: ({ theme, ownerState }) => {
          const color = ownerState.color && ownerState.color !== 'default' ? theme.palette[ownerState.color].main : theme.palette.text.secondary;
          return { fontWeight: 700, fontSize: '.7rem', borderRadius: 7, border: 'none', color, backgroundColor: alpha(color, .1) };
        },
        sizeSmall: { height: 25 },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: { border: 'none', padding: '15px 18px', fontVariantNumeric: 'tabular-nums' },
        head: {
          fontWeight: 700, fontSize: '.66rem', letterSpacing: '.045em', textTransform: 'uppercase',
          color: '#F4FAF7', backgroundColor: 'var(--workspace-accent-deep)', whiteSpace: 'nowrap',
          '&:first-of-type': { borderTopLeftRadius: 10 },
          '&:last-of-type': { borderTopRightRadius: 10 },
        },
        body: { fontSize: '.79rem' },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: ({ theme }) => ({
          '&:nth-of-type(even)': { backgroundColor: alpha(theme.palette.text.primary, .018) },
          '&.MuiTableRow-hover:hover': { backgroundColor: alpha(theme.palette.primary.main, .055) },
        }),
      },
    },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 22, boxShadow: floatingShadow } } },
    MuiDialogTitle: { styleOverrides: { root: { padding: '24px 24px 18px', fontWeight: 750, fontSize: '1.1rem' } } },
    MuiDialogContent: { styleOverrides: { root: { padding: '12px 24px 24px' } } },
    MuiDialogActions: { styleOverrides: { root: { padding: '16px 24px 22px' } } },
    MuiAlert: { styleOverrides: { root: { borderRadius: 12, border: 'none' } } },
    MuiDivider: { styleOverrides: { root: { border: 'none', height: 8 } } },
    MuiAvatar: { styleOverrides: { root: { fontWeight: 750 } } },
    MuiLinearProgress: { styleOverrides: { root: { borderRadius: 8, height: 5, backgroundColor: 'var(--workspace-tint)' }, bar: { borderRadius: 8 } } },
    MuiListItemButton: { styleOverrides: { root: { borderRadius: 10 } } },
  },
};

export function buildTheme(mode: 'light' | 'dark', accentColor: ThemeColor) {
  const color = THEME_COLORS[accentColor] || THEME_COLORS.teal;
  const dark = mode === 'dark';
  return createTheme({
    ...commonTheme,
    palette: {
      mode,
      primary: { main: dark ? color.light : color.main, light: color.light, dark: color.dark, contrastText: dark ? '#132D28' : '#FFFFFF' },
      secondary: { main: dark ? '#FFC178' : '#B45309' },
      background: { default: dark ? '#102426' : '#EAF4F2', paper: dark ? '#1C3435' : '#FFFFFF' },
      text: { primary: dark ? '#F0F8F5' : '#173E3C', secondary: dark ? '#B7D0C9' : '#536E68' },
      success: { main: dark ? '#71D9A2' : '#18764B', light: dark ? '#214739' : '#E1F5E9' },
      warning: { main: dark ? '#FFC178' : '#A95A08', light: dark ? '#4A3824' : '#FFF0D9' },
      error: { main: dark ? '#FFACA2' : '#C23E35', light: dark ? '#4C2F30' : '#FDEBE8' },
      info: { main: dark ? '#8ACBEF' : '#1C6F9E', light: dark ? '#273E4D' : '#E4F3FA' },
      divider: 'rgba(0,0,0,0)',
      action: { hover: dark ? 'rgba(255,255,255,.04)' : 'rgba(35,61,55,.04)', selected: dark ? 'rgba(255,255,255,.08)' : 'rgba(35,61,55,.07)' },
    },
  });
}

export const lightTheme = buildTheme('light', 'teal');
export const darkTheme = buildTheme('dark', 'teal');