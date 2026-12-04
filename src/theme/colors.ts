export const Colors = {
  background: '#090A0D',
  backgroundSecondary: '#111318',
  card: '#161922',
  cardElevated: '#1D212D',
  cardBorder: '#272C3D',
  borderLight: '#353B50',
  
  // Brand accents (Berzerk aggressive color scheme)
  primary: '#FF3B30', // Electric Crimson
  primaryGlow: 'rgba(255, 59, 48, 0.25)',
  accent: '#FF6B00', // Molten Orange
  
  // Status & PR indicators
  gold: '#FFD60A', // PR Gold
  goldGlow: 'rgba(255, 214, 10, 0.2)',
  success: '#30D158', // Cyber Emerald
  successGlow: 'rgba(48, 209, 88, 0.2)',
  warning: '#FF9F0A',
  danger: '#FF453A',
  info: '#0A84FF',
  
  // Set Tag badges
  warmupBadge: '#FF9F0A',
  normalBadge: '#0A84FF',
  dropBadge: '#BF5AF2',
  failureBadge: '#FF3B30',

  // Typography
  text: '#FFFFFF',
  textSecondary: '#A2A9B8',
  textMuted: '#687082',
  textDisabled: '#404656',

  // Interactive
  buttonBg: '#FF3B30',
  buttonText: '#FFFFFF',
  inputBg: '#1A1E29',
  inputBorder: '#2D3345',
};

export const Shadows = {
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 5,
  },
  glow: {
    shadowColor: '#FF3B30',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  goldGlow: {
    shadowColor: '#FFD60A',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 10,
  }
};
