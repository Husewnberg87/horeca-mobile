import { useColorScheme } from 'react-native';
import { usePrefs } from '@/store/prefs';
import { palettes } from '.';

/** The chosen theme, or the phone's when the choice is "System". */
export function useDark() {
  const phone = useColorScheme();
  const choice = usePrefs((s) => s.theme);
  return (choice === 'system' ? phone : choice) === 'dark';
}

export const useColors = () => palettes[useDark() ? 'dark' : 'light'];
