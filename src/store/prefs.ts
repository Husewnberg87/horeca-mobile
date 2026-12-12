import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type ThemeChoice = 'light' | 'dark' | 'system';
export type Language = 'en' | 'az';

type Prefs = {
  theme: ThemeChoice;
  language: Language | null; // null = follow the phone
  setTheme: (theme: ThemeChoice) => void;
  setLanguage: (language: Language) => void;
};

export const usePrefs = create<Prefs>()(
  persist(
    (set) => ({
      theme: 'system',
      language: null,
      setTheme: (theme) => set({ theme }),
      setLanguage: (language) => set({ language }),
    }),
    { name: 'horeca.prefs', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
