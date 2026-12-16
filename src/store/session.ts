import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import type { Auth, Business, User } from '@/api/types';
import { tokens } from './tokens';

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
  expire: () => Promise<void>;
  setBusiness: (business: Business | null) => Promise<void>;
};

export const useSession = create<Session>((set, get) => {
  const persist = () => {
    const { user, business } = get();
    return AsyncStorage.setItem(SESSION, JSON.stringify({ user, business }));
  };
  return {
    ready: false,
    token: null,
    user: null,
    business: null,
    expired: false,
    restore: async () => {
      try {
        const token = await tokens.get();
        const saved = JSON.parse((await AsyncStorage.getItem(SESSION)) ?? '{}');
        set({ token, user: saved.user ?? null, business: saved.business ?? null });
      } finally {
        set({ ready: true });
      }
    },
    signIn: async (auth) => {
      await tokens.set(auth.accessToken);
      // A different person on the same phone starts without the previous business.
      const business = get().user?.id === auth.user.id ? get().business : null;
      set({ token: auth.accessToken, user: auth.user, business, expired: false });
      await persist();
    },
    signOut: async () => {
      set({ token: null, user: null, business: null, expired: false });
      await tokens.remove();
      await AsyncStorage.removeItem(SESSION);
    },
    // Keeps the user and business, so work continues after logging in again.
    expire: async () => {
      set({ token: null, expired: true });
      await tokens.remove();
    },
    setBusiness: async (business) => {
      set({ business });
      await persist();
    },
  };
});
