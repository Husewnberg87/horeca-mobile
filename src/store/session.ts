import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import type { Auth, Business, User } from '@/api/types';

const TOKEN = 'horeca.token';
const SESSION = 'horeca.session';

type Session = {
  ready: boolean;
  token: string | null;
  user: User | null;
  business: Business | null;
  expired: boolean;
  restore: () => Promise<void>;
  signIn: (auth: Auth) => Promise<void>;
  signOut: () => Promise<void>;
  expire: () => void;
  setBusiness: (business: Business | null) => void;
};

export const useSession = create<Session>((set, get) => {
  const persist = () => {
    const { user, business } = get();
    void AsyncStorage.setItem(SESSION, JSON.stringify({ user, business }));
  };
  return {
    ready: false,
    token: null,
    user: null,
    business: null,
    expired: false,
    restore: async () => {
      try {
        const token = await SecureStore.getItemAsync(TOKEN);
        const saved = JSON.parse((await AsyncStorage.getItem(SESSION)) ?? '{}');
        set({ token, user: saved.user ?? null, business: saved.business ?? null });
      } finally {
        set({ ready: true });
      }
    },
    signIn: async (auth) => {
      await SecureStore.setItemAsync(TOKEN, auth.accessToken);
      // A different person on the same phone starts without the previous business.
      const business = get().user?.id === auth.user.id ? get().business : null;
      set({ token: auth.accessToken, user: auth.user, business, expired: false });
      persist();
    },
    signOut: async () => {
      set({ token: null, user: null, business: null, expired: false });
      await SecureStore.deleteItemAsync(TOKEN);
      await AsyncStorage.removeItem(SESSION);
    },
    // Keeps user, business and cart so work continues after logging in again.
    expire: () => {
      set({ token: null, expired: true });
      void SecureStore.deleteItemAsync(TOKEN);
    },
    setBusiness: (business) => {
      set({ business });
      persist();
    },
  };
});
