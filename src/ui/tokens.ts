// Sade, açık arayüz: gri zemin, beyaz yüzeyler, tek mavi vurgu. Renk oyunun sahnesinde.
export const color = {
  bg: '#F2F2F7',
  surface: '#FFFFFF',
  surfaceStrong: '#E9E9EE',
  scrim: 'rgba(0,0,0,0.35)',
  border: '#E1E1E6',
  borderStrong: '#CFCFD6',
  track: '#DCDCE2',
  text: '#1C1C1E',
  textMuted: '#4B4B50',
  textFaint: '#636369',
  accent: '#0071E3',
  accentInk: '#FFFFFF',
  success: '#1F7F37',
  gold: '#FFC53D',
  goldInk: '#3A2600',
  goldText: '#8F5E00', // beyaz üstünde altın yazı
  goldIcon: '#B27700',
  danger: '#D70015',
  heart: '#FF3B30',
  // sahnenin üstünde duran yazı ve düğmeler
  onScene: '#FFFFFF',
  floating: 'rgba(255,255,255,0.92)',
};

// iPhone'un kendi yazı tipi kullanılır, buradakiler yalnızca kalınlık
export const font = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  black: '800',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const radius = { md: 12, lg: 16, card: 22, xl: 24, pill: 999 };
