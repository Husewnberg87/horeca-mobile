import { useLocales } from 'expo-localization';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
// @ts-expect-error: React Native ships no types for this path, and mocking it is how the phone's theme is set.
import useColorScheme from 'react-native/Libraries/Utilities/useColorScheme';
import az from '@/i18n/az.json';
import { useCart } from '@/store/cart';
import { usePrefs } from '@/store/prefs';
import { useSession } from '@/store/session';
import { palettes } from '@/theme';
import { reply } from '../../test/fakes';
import { auth, bakery, cafe, openApp, press, resetApp, server, type } from '../../test/app';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: jest.fn(() => 'light') }));
const phoneTheme = (theme: 'light' | 'dark') => jest.mocked(useColorScheme).mockReturnValue(theme);

beforeEach(async () => {
  await resetApp();
  useCart.getState().clear();
  phoneTheme('light');
  server({
    'GET /businesses': () => reply(200, [cafe, bakery]),
    'GET /businesses/3/recipes': () => reply(200, { content: [{ id: 1, name: 'Latte', sellingPrice: 4.5, ingredients: [] }] }),
    'GET /businesses/3/inventory': () => reply(200, { content: [] }),
    'GET /businesses/4/recipes': () => reply(200, { content: [] }),
    'GET /businesses/4/inventory': () => reply(200, { content: [] }),
    'POST /auth/login': () => reply(200, { accessToken: 'other', user: { id: 2, email: 'maya@horeca.test', fullName: 'Maya Lin' } }),
  });
});

async function openMore(language = 'en') {
  await openApp({ business: cafe, language });
  await fireEvent.press(await screen.findByTestId('tab-more'));
}

async function openProfile(language = 'en') {
  await openMore(language);
  await press(/^(Profile|Profil)$/);
  await screen.findByText(auth.user.email);
}

/** Closes the app and starts it again; only what was saved on the phone survives. */
async function reopen(phoneLanguage = 'en') {
  await screen.unmount();
  useSession.setState({ ready: false, token: null, user: null, business: null });
  usePrefs.setState({ ready: false, language: null, theme: 'system' });
  jest.mocked(useLocales).mockReturnValue([{ languageCode: phoneLanguage }] as unknown as ReturnType<typeof useLocales>);
  await renderRouter('./src/app');
}

const nameColour = (theme: 'light' | 'dark') => expect(screen.getByText(auth.user.fullName)).toHaveStyle({ color: palettes[theme].text });

describe('More', () => {
  test('133. it is a tab with Profile and Switch business, and the bell', async () => {
    await openMore();
    expect(screen).toHavePathname('/more');
    expect(screen.getByRole('button', { name: 'Profile' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Switch business' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Alerts' })).toBeOnTheScreen();
  });

  test('134. "Profile" opens your profile, and back returns', async () => {
    await openProfile();
    expect(screen).toHavePathname('/profile');
    await press('Back');
    await waitFor(() => expect(screen).toHavePathname('/more'));
  });

  test('135. "Switch business" opens the business list', async () => {
    await openMore();
    await press('Switch business');
    await waitFor(() => expect(screen).toHavePathname('/businesses'));
  });
});

describe('Profile', () => {
  test('136. it shows name, initials and email', async () => {
    await openProfile();
    expect(screen.getByText('Elena Rostova')).toBeOnTheScreen();
    expect(screen.getByText('ER')).toBeOnTheScreen();
    expect(screen.getByText('elena@horeca.test')).toBeOnTheScreen();
  });

  test('137. it shows the current business, which opens the list', async () => {
    await openProfile();
    await press(`Current business, ${cafe.name}`);
    await waitFor(() => expect(screen).toHavePathname('/businesses'));
  });
});

describe('Language', () => {
  test('138. it follows the phone until you choose', async () => {
    await openProfile('az');
    expect(screen.getByRole('button', { name: 'Azərbaycan' })).toBeSelected();
    expect(screen.getByRole('button', { name: az.auth.logout })).toBeOnTheScreen();
  });

  test('139. choosing changes the text at once, including the bottom bar', async () => {
    await openProfile();
    await press('Azərbaycan');
    expect(await screen.findByRole('button', { name: az.auth.logout })).toBeOnTheScreen();
    await press(az.common.back);
    expect(await screen.findByText(az.tabs.home)).toBeOnTheScreen();
    await press(az.more.profile);
    await press('English');
    expect(await screen.findByRole('button', { name: 'Log out' })).toBeOnTheScreen();
  });

  test('140. the choice survives reopening and logging out', async () => {
    await openProfile();
    await press('Azərbaycan');
    await screen.findByRole('button', { name: az.auth.logout });
    await reopen('en');
    expect(await screen.findByText(az.tabs.home)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('tab-more'));
    await press(az.more.profile);
    await press(az.auth.logout);
    expect(await screen.findByRole('button', { name: az.auth.login })).toBeOnTheScreen();
  });
});

describe('Theme', () => {
  test('141. Light, Dark and System; System follows the phone', async () => {
    phoneTheme('dark');
    await openProfile();
    expect(screen.getByRole('button', { name: 'System' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Light' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Dark' })).toBeOnTheScreen();
    nameColour('dark');
  });

  test('142. choosing one changes the colours at once', async () => {
    await openProfile();
    nameColour('light');
    await press('Dark');
    nameColour('dark');
    phoneTheme('dark');
    await press('Light');
    nameColour('light');
  });

  test('143. the choice is kept', async () => {
    await openProfile();
    await press('Dark');
    await reopen();
    await fireEvent.press(await screen.findByTestId('tab-more'));
    await press('Profile');
    expect(await screen.findByRole('button', { name: 'Dark' })).toBeSelected();
    nameColour('dark');
  });
});

describe('Log out', () => {
  test('144. it goes to Welcome, and stays logged out', async () => {
    await openProfile();
    await press('Log out');
    expect(await screen.findByRole('button', { name: 'Create account' })).toBeOnTheScreen();
    await reopen();
    expect(await screen.findByRole('button', { name: 'Create account' })).toBeOnTheScreen();
  });

  test('145. the next person sees none of your data or order', async () => {
    await openApp({ business: cafe });
    await fireEvent.press(await screen.findByTestId('tab-sell'));
    await press(/^Latte,/);
    await fireEvent.press(screen.getByTestId('tab-more'));
    await press('Profile');
    await press('Log out');
    await press('Log in');
    await type('Email', 'maya@horeca.test');
    await type('Password', 'password123');
    await press('Log in');
    await screen.findByText('Choose business');
    expect(screen.queryByText('Elena Rostova')).not.toBeOnTheScreen();
    expect(useCart.getState().lines).toHaveLength(0);
  });
});
