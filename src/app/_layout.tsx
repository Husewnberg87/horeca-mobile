import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces';
import { NunitoSans_400Regular, NunitoSans_600SemiBold, NunitoSans_700Bold } from '@expo-google-fonts/nunito-sans';
import NetInfo from '@react-native-community/netinfo';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import '@/i18n';
import { useCart } from '@/store/cart';
import { useSession } from '@/store/session';
import { useColors, useIsDark } from '@/theme';

void SplashScreen.preventAutoHideAsync();

onlineManager.setEventListener((setOnline) => NetInfo.addEventListener((s) => setOnline(s.isConnected !== false)));

const queryClient = new QueryClient({
  defaultOptions: {
    // Retry reads only when the server was unreachable or failed; never retry writes.
    queries: { retry: (count, e) => count < 1 && e instanceof ApiError && (e.status === 0 || e.status >= 500), networkMode: 'always' },
    mutations: { retry: false, networkMode: 'always' },
  },
});

export default function RootLayout() {
  const c = useColors();
  const dark = useIsDark();
  const [fontsLoaded] = useFonts({ Fraunces_600SemiBold, NunitoSans_400Regular, NunitoSans_600SemiBold, NunitoSans_700Bold });
  const { ready, token, business, user, restore } = useSession();

  useEffect(() => {
    void restore();
  }, [restore]);

  useEffect(() => {
    if (ready && fontsLoaded) void SplashScreen.hideAsync();
  }, [ready, fontsLoaded]);

  useEffect(() => {
    // Cached server data belongs to one account.
    if (!user) queryClient.clear();
    else if (business) useCart.getState().ensureOwner(`${user.id}:${business.id}`);
  }, [user, business]);

  if (!ready || !fontsLoaded) return null;

  const base = dark ? DarkTheme : DefaultTheme;
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider value={{ ...base, colors: { ...base.colors, background: c.bg, card: c.card, border: c.border, primary: c.primary, text: c.text } }}>
          <StatusBar style={dark ? 'light' : 'dark'} />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Protected guard={!token}>
              <Stack.Screen name="(auth)" />
            </Stack.Protected>
            <Stack.Protected guard={!!token}>
              <Stack.Screen name="(onboarding)" />
            </Stack.Protected>
            <Stack.Protected guard={!!token && !!business}>
              <Stack.Screen name="(app)" />
            </Stack.Protected>
          </Stack>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
