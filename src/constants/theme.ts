export const COLORS = {
  primary: '#176B62',
  darkTeal: '#124F49',
  primaryLight: '#E6F2F0',
  background: '#F6F8F7',
  card: '#FFFFFF',
  textPrimary: '#233431',
  textSecondary: '#71817C',
  border: '#E3EAE6',
  success: '#27865B',
  successLight: '#E8F5EE',
  warning: '#D69A36',
  warningLight: '#FDF5E6',
  danger: '#C95353',
  dangerLight: '#FCEBEB',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40,
} as const;

export const RADII = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
} as const;

export const TYPOGRAPHY = {
  patient: {
    hero: { fontSize: 28, lineHeight: 36, fontWeight: '700' as const },
    h1: { fontSize: 24, lineHeight: 32, fontWeight: '700' as const },
    h2: { fontSize: 20, lineHeight: 28, fontWeight: '600' as const },
    body: { fontSize: 17, lineHeight: 25, fontWeight: '400' as const },
    bodyBold: { fontSize: 17, lineHeight: 25, fontWeight: '600' as const },
    caption: { fontSize: 15, lineHeight: 21, fontWeight: '400' as const },
    button: { fontSize: 18, lineHeight: 24, fontWeight: '600' as const },
  },
  family: {
    hero: { fontSize: 24, lineHeight: 32, fontWeight: '700' as const },
    h1: { fontSize: 22, lineHeight: 28, fontWeight: '700' as const },
    h2: { fontSize: 18, lineHeight: 24, fontWeight: '600' as const },
    body: { fontSize: 15, lineHeight: 22, fontWeight: '400' as const },
    bodyBold: { fontSize: 15, lineHeight: 22, fontWeight: '600' as const },
    caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' as const },
    button: { fontSize: 16, lineHeight: 22, fontWeight: '600' as const },
  },
} as const;

export const TOUCH_TARGET_MIN = 48;
