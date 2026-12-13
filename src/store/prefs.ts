import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

const PREFS = 'horeca.prefs';

export type Language = 'en' | 'az';
export type ThemeChoice = 'light' | 'dark' | 'system';

type Prefs = {
  ready: boolean;
  /** null follows the phone. */
  language: Language | null;
  theme: ThemeChoice;
  restore: () => Promise<void>;
  setLanguage: (language: Language) => Promise<void>;
  setTheme: (theme: ThemeChoice) => Promise<void>;
};

// Kept with the phone, not the account, so logging out leaves them alone.
export const usePrefs = create<Prefs>((set, get) => {
  const persist = () => {
    const { language, theme } = get();
    return AsyncStorage.setItem(PREFS, JSON.stringify({ language, theme }));
  };
  return {
    ready: false,
    language: null,
    theme: 'system',
    restore: async () => {
      try {
        const saved = JSON.parse((await AsyncStorage.getItem(PREFS)) ?? '{}');
        set({ language: saved.language ?? null, theme: saved.theme ?? 'system' });
      } finally {
        set({ ready: true });
      }
    },
    setLanguage: async (language) => {
      set({ language });
      await persist();
    },
    setTheme: async (theme) => {
      set({ theme });
      await persist();
    },
  };
});
