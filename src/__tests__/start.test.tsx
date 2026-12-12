import { screen } from 'expo-router/testing-library';
import { reply } from '../../test/fakes';
import { cafe, openApp, press, resetApp, server } from '../../test/app';

beforeEach(async () => {
  await resetApp();
  server({ 'GET /businesses': () => reply(200, []) });
});

describe('Where the app opens', () => {
  test('39. someone not logged in sees Welcome', async () => {
    await openApp();
    expect(await screen.findByText('HoReCa')).toBeOnTheScreen();
    expect(screen).toHavePathname('/welcome');
  });

  test('40. logged in with no chosen business sees Choose business', async () => {
    await openApp({ loggedIn: true });
    expect(await screen.findByText('Choose business')).toBeOnTheScreen();
    expect(screen).toHavePathname('/businesses');
  });

  test('41. with a chosen business the app goes straight to Home', async () => {
    await openApp({ business: cafe });
    expect(await screen.findByText('Corner Café')).toBeOnTheScreen();
    expect(screen).toHavePathname('/home');
  });
});

describe('Welcome', () => {
  test('42. shows the name, the description and three features', async () => {
    await openApp();
    for (const text of [
      'HoReCa',
      'Track stock and daily sales for your café, all in one calm place.',
      'Record sales in seconds',
      'Watch ingredient levels live',
      'Catch low stock before the rush',
    ]) {
      expect(await screen.findByText(text)).toBeOnTheScreen();
    }
  });

  test.each([
    ['Create account', '/register'],
    ['Log in', '/login'],
  ])('43. "%s" opens its screen', async (button, path) => {
    await openApp();
    await press(button);
    expect(screen).toHavePathname(path);
  });
});

describe('Language', () => {
  test('61. a phone set to Azerbaijani shows Azerbaijani', async () => {
    await openApp({ language: 'az' });
    expect(await screen.findByRole('button', { name: 'Daxil ol' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Hesab yarat' })).toBeOnTheScreen();
  });

  test('61. any other language shows English', async () => {
    await openApp({ language: 'de' });
    expect(await screen.findByRole('button', { name: 'Log in' })).toBeOnTheScreen();
  });
});
