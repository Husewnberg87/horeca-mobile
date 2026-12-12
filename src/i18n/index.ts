import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { usePrefs, type Language } from '@/store/prefs';
import az from './az.json';
import en from './en.json';

const deviceLanguage = (): Language => (getLocales()[0]?.languageCode === 'az' ? 'az' : 'en');

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, az: { translation: az } },
  lng: usePrefs.getState().language ?? deviceLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

usePrefs.subscribe((s) => {
  const language = s.language ?? deviceLanguage();
  if (language !== i18n.language) void i18n.changeLanguage(language);
});

export default i18n;
