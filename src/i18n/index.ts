import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import az from './az.json';
import en from './en.json';

export const languageFor = (phoneLanguage: string | null | undefined) => (phoneLanguage === 'az' ? 'az' : 'en');

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, az: { translation: az } },
  lng: 'en', // the root layout switches to the phone's language
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  initAsync: false,
});

export default i18n;
