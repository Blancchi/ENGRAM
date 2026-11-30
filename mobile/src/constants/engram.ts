/**
 * ENGRAM design tokens (dark neon theme from the ENGRAM.pdf mockups).
 * All styled components read colors, gradients and spacing from here.
 */
export const C = {
  bg: '#02030B',
  bgDeep: '#010208',
  card: '#0C1331',
  cardAlt: '#101A3D',
  cardBorder: '#26315A',
  input: '#0E1636',
  inputBorder: '#2A3765',
  authInput: '#070920',

  text: '#FFFFFF',
  textSoft: '#D5DAEA',
  textMuted: '#9AA3C0',
  textDim: '#5F6888',

  cyan: '#22D3EE',
  blue: '#0A8CFF',
  linkBlue: '#1E8BFF',
  purple: '#A10BE0',
  violet: '#7B5CFF',
  magenta: '#D61BF0',
  amber: '#F6C66A',
  green: '#5EE0B0',
  greenBg: '#123A33',
  danger: '#FF4D6D',
  dangerSoft: '#FF7A93',
  dangerBg: '#2A1426',
  dangerBorder: '#6B2E4A',

  // Settings screen uses light cards in the mockup.
  lightCard: '#FFFFFF',
  lightProfile: '#D6E6F5',
  lightText: '#111111',
  lightMuted: '#8A8FA0',
  logoutBg: '#F6C4C4',
  logoutText: '#C0121F',
} as const;

/** CSS gradient strings for React Native's built-in `backgroundImage` style. */
export const G = {
  primary: `linear-gradient(90deg, ${C.blue} 0%, ${C.purple} 100%)`,
  primaryDiag: `linear-gradient(135deg, ${C.blue} 0%, ${C.purple} 100%)`,
  auth: 'linear-gradient(90deg, #0A2A6E 0%, #5A0A9E 100%)',
  authBorder: 'linear-gradient(90deg, #0B4FA8 0%, #8A12C8 100%)',
  logoBorder: `linear-gradient(135deg, ${C.cyan} 0%, ${C.violet} 50%, ${C.magenta} 100%)`,
  logoFill: 'linear-gradient(160deg, #5A1BB8 0%, #0A8CFF 100%)',
  brandText: `linear-gradient(90deg, ${C.cyan} 0%, ${C.magenta} 100%)`,
  cardBorder: `linear-gradient(135deg, ${C.blue} 0%, ${C.purple} 100%)`,
  tabBorder: `linear-gradient(90deg, ${C.blue} 0%, ${C.magenta} 100%)`,
  cyanToPurple: `linear-gradient(90deg, ${C.cyan} 0%, #A50BF5 100%)`,
} as const;

export const S = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export const R = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;
