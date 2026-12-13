import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces';
import { NunitoSans_400Regular, NunitoSans_600SemiBold, NunitoSans_700Bold } from '@expo-google-fonts/nunito-sans';
import NetInfo from '@react-native-community/netinfo';
import { onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { useLocales } from 'expo-localization';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createQueryClient } from '@/api/queryClient';
import i18n, { languageFor } from '@/i18n';
import { useCart } from '@/store/cart';
import { useSession } from '@/store/session';
import { useColors } from '@/theme/useColors';

void SplashScreen.preventAutoHideAsync();

onlineManager.setEventListener((setOnline) => NetInfo.addEventListener((state) => setOnline(state.isConnected !== false)));

export default function RootLayout() {
  const c = useColors();
  const dark = useColorScheme() === 'dark';
  const [queryClient] = useState(createQueryClient);
  const [fontsLoaded] = useFonts({ Fraunces_600SemiBold, NunitoSans_400Regular, NunitoSans_600SemiBold, NunitoSans_700Bold });
  const { ready, token, user, business, restore } = useSession();
  const language = languageFor(useLocales()[0]?.languageCode);

  useEffect(() => {
    void restore();
  }, [restore]);

  useEffect(() => {
    void i18n.changeLanguage(language);
  }, [language]);

  useEffect(() => {
    if (ready && fontsLoaded) void SplashScreen.hideAsync();
  }, [ready, fontsLoaded]);

  // Cached server data belongs to the person who was logged in.
  useEffect(() => {
    if (!token) queryClient.clear();
  }, [token, queryClient]);

  // Logging in again after an expired session keeps the order; logging out or switching business does not.
  const owner = user && business ? `${user.id}:${business.id}` : '';
  useEffect(() => {
    useCart.getState().ensureOwner(owner);
  }, [owner]);

  if (!ready || !fontsLoaded) return null;

  const base = dark ? DarkTheme : DefaultTheme;
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider value={{ ...base, colors: { ...base.colors, background: c.bg, card: c.card, border: c.border, primary: c.primary, text: c.text } }}>
          <StatusBar style={dark ? 'light' : 'dark'} />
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
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
