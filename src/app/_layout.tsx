import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces';
import { NunitoSans_400Regular, NunitoSans_600SemiBold, NunitoSans_700Bold } from '@expo-google-fonts/nunito-sans';
import NetInfo from '@react-native-community/netinfo';
import { onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { useLocales } from 'expo-localization';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createQueryClient } from '@/api/queryClient';
import { OfflineFrame } from '@/features/OfflineFrame';
import i18n, { languageFor } from '@/i18n';
import { useCart } from '@/store/cart';
import { usePrefs } from '@/store/prefs';
import { useSession } from '@/store/session';
import { useColors, useDark } from '@/theme/useColors';
import { Button, Txt } from '@/ui';

void SplashScreen.preventAutoHideAsync();

onlineManager.setEventListener((setOnline) => NetInfo.addEventListener((state) => setOnline(state.isConnected !== false)));

/** Shown in place of the app if a screen crashes. Trying again starts it afresh, with nothing cached. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const c = useColors();
  const { t } = useTranslation();
  return (
    <View style={{ flex: 1, justifyContent: 'center', gap: 16, padding: 24, backgroundColor: c.bg }}>
      <Txt variant="title" style={{ textAlign: 'center' }}>{t('errors.generic')}</Txt>
      <Button title={t('common.retry')} onPress={() => void retry()} />
    </View>
  );
}

export default function RootLayout() {
  const c = useColors();
  const dark = useDark();
  const [queryClient] = useState(createQueryClient);
  const [fontsLoaded] = useFonts({ Fraunces_600SemiBold, NunitoSans_400Regular, NunitoSans_600SemiBold, NunitoSans_700Bold });
  const { ready, token, user, business, restore } = useSession();
  const phoneLanguage = languageFor(useLocales()[0]?.languageCode);
  const { ready: prefsReady, language: chosen, restore: restorePrefs } = usePrefs();
  const language = chosen ?? phoneLanguage;

  useEffect(() => {
    void restore();
    void restorePrefs();
  }, [restore, restorePrefs]);

  useEffect(() => {
    void i18n.changeLanguage(language);
  }, [language]);

  useEffect(() => {
    if (ready && prefsReady && fontsLoaded) void SplashScreen.hideAsync();
  }, [ready, prefsReady, fontsLoaded]);

  // Cached server data belongs to the person who was logged in.
  useEffect(() => {
    if (!token) queryClient.clear();
  }, [token, queryClient]);

  // Logging in again after an expired session keeps the order; logging out or switching business does not.
  const owner = user && business ? `${user.id}:${business.id}` : '';
  useEffect(() => {
    useCart.getState().ensureOwner(owner);
  }, [owner]);

  if (!ready || !prefsReady || !fontsLoaded) return null;

  const base = dark ? DarkTheme : DefaultTheme;
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider value={{ ...base, colors: { ...base.colors, background: c.bg, card: c.card, border: c.border, primary: c.primary, text: c.text } }}>
          <StatusBar style={dark ? 'light' : 'dark'} />
          <OfflineFrame>
            <Stack screenOptions={{ headerShown: false }}>
              {/* The guards block screens that are not allowed; index.tsx sends the person to the right one. */}
              <Stack.Protected guard={!!token && !!business}>
                <Stack.Screen name="(app)" />
              </Stack.Protected>
              <Stack.Protected guard={!!token}>
                <Stack.Screen name="(onboarding)" />
              </Stack.Protected>
              <Stack.Protected guard={!token}>
                <Stack.Screen name="(auth)" />
              </Stack.Protected>
              <Stack.Screen name="index" />
            </Stack>
          </OfflineFrame>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
