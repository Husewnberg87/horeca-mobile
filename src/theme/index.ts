import { useColorScheme } from 'react-native';
import { usePrefs } from '@/store/prefs';

const light = {
  bg: '#FBF6EF', card: '#FFFFFF', border: '#EADFD1', soft: '#F5EFE6', text: '#2B1B12', muted: '#6F5B4C',
  primary: '#8A4B24', onPrimary: '#FFFFFF', accent: '#D98E4A', scrim: 'rgba(43,27,18,0.4)',
  inBg: '#E5F0E1', inText: '#2F6B2A', lowBg: '#FCEBCB', lowText: '#8A5300', outBg: '#F9DEDA', outText: '#A8261B',
};

export type Colors = typeof light;

const dark: Colors = {
  bg: '#1C130E', card: '#291D16', border: '#43322A', soft: '#35261D', text: '#F6EDE3', muted: '#BFAA99',
  primary: '#E2A36B', onPrimary: '#2B1B12', accent: '#D98E4A', scrim: 'rgba(0,0,0,0.55)',
  inBg: '#1F3320', inText: '#9CD18F', lowBg: '#3D2C0D', lowText: '#F2C162', outBg: '#41201B', outText: '#FF9C8F',
};

export function useIsDark() {
  const system = useColorScheme();
  const choice = usePrefs((s) => s.theme);
  return choice === 'system' ? system === 'dark' : choice === 'dark';
}

export const useColors = () => (useIsDark() ? dark : light);

export const fonts = {
  heading: 'Fraunces_600SemiBold',
  regular: 'NunitoSans_400Regular',
  semibold: 'NunitoSans_600SemiBold',
  bold: 'NunitoSans_700Bold',
};
