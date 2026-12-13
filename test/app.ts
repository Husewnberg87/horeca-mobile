// Starts the whole app for a screen test, with a fake server and a chosen login state.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocales } from 'expo-localization';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import type { Auth, Business } from '@/api/types';
import { usePrefs } from '@/store/prefs';
import { useSession } from '@/store/session';
import { fetchMock, reply, streams } from './fakes';

export const auth: Auth = { accessToken: 'token', user: { id: 1, email: 'elena@horeca.test', fullName: 'Elena Rostova' } };
export const cafe: Business = { id: 3, name: 'Corner Café', myRole: 'MANAGER' };
export const bakery: Business = { id: 4, name: 'Old Town Bakery', myRole: 'EMPLOYEE' };

type Answer = ReturnType<typeof reply> | Promise<ReturnType<typeof reply>>;

const EMPTY: [string, unknown][] = [
  ['/notifications/unread-count', { unread: 0 }],
  ['/reports/inventory-overview', { totalItems: 0, inStock: 0, lowStock: 0, outOfStock: 0, items: [] }],
  ['/sales', { content: [], totalPages: 0 }],
  ['/suppliers', { content: [] }],
];

/** Fake server: keys look like "POST /auth/login". */
export function server(routes: Record<string, (body: any) => Answer>) {
  fetchMock.mockImplementation(async (url: string, init: { method: string; body?: string }) => {
    const key = `${init.method} ${url.split('/api/v1')[1]}`;
    // A route without a query answers any query.
    const route = routes[key] ?? routes[key.split('?')[0]];
    // Home and the bell are on the way to most screens, so an empty answer stands in unless a test says otherwise.
    if (!route && key.startsWith('GET ')) {
      const empty = EMPTY.find(([end]) => key.split('?')[0].endsWith(end));
      if (empty) return reply(200, empty[1]);
    }
    if (!route) throw new Error(`No fake reply for ${key}`);
    return route(init.body ? JSON.parse(init.body) : undefined);
  });
}

export const requests = () => fetchMock.mock.calls.map(([url, init]) => `${init.method} ${url.split('/api/v1')[1]}`);

type State = { loggedIn?: boolean; business?: Business; language?: string };

export async function openApp({ loggedIn, business, language = 'en' }: State = {}) {
  jest.mocked(useLocales).mockReturnValue([{ languageCode: language }] as unknown as ReturnType<typeof useLocales>);
  if (loggedIn || business) {
    await useSession.getState().signIn(auth);
    if (business) await useSession.getState().setBusiness(business);
    // Forget what is in memory, so the app has to restore it as it does on a real start.
    useSession.setState({ ready: false, token: null, user: null, business: null });
  }
  return renderRouter('./src/app');
}

export async function resetApp() {
  fetchMock.mockReset();
  streams.length = 0;
  globalThis.fetch = fetchMock;
  await useSession.getState().signOut();
  // Language and theme are kept on the phone; each test starts without a choice.
  await AsyncStorage.clear();
  usePrefs.setState({ ready: false, language: null, theme: 'system' });
  useSession.setState({ ready: false });
}

export const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole('button', { name }));
export const type = async (label: string, value: string) => fireEvent.changeText(await screen.findByLabelText(label), value);
