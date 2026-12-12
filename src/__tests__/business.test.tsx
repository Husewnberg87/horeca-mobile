import { screen } from 'expo-router/testing-library';
import { useSession } from '@/store/session';
import { reply, serverError } from '../../test/fakes';
import { auth, bakery, cafe, openApp, press, requests, resetApp, server, type } from '../../test/app';

beforeEach(resetApp);

const list = (businesses: unknown[]) => server({ 'GET /businesses': () => reply(200, businesses) });

describe('Choose business', () => {
  test('54. each business appears with your role', async () => {
    list([cafe, bakery]);
    await openApp({ loggedIn: true });
    expect(await screen.findByRole('button', { name: /Corner Café.*Manager/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Old Town Bakery.*Employee/ })).toBeOnTheScreen();
  });

  test('55. tapping one opens Home for that business', async () => {
    list([cafe, bakery]);
    await openApp({ loggedIn: true });
    await press(/Old Town Bakery/);
    expect(screen).toHavePathname('/home');
    expect(useSession.getState().business).toEqual(bakery);
  });

  test('56. with none yet, the screen offers to create one', async () => {
    list([]);
    await openApp({ loggedIn: true });
    expect(await screen.findByText('You have no business yet.')).toBeOnTheScreen();
    await press('Create business');
    expect(screen).toHavePathname('/create-business');
  });

  test('57. if loading fails, "Try again" reloads the list', async () => {
    server({ 'GET /businesses': () => serverError(404, 'NOT_FOUND') });
    await openApp({ loggedIn: true });
    await screen.findByRole('button', { name: 'Try again' });
    list([cafe]);
    await press('Try again');
    expect(await screen.findByText('Corner Café')).toBeOnTheScreen();
  });

  test('58. "Log out" returns you to Welcome', async () => {
    list([cafe]);
    await openApp({ loggedIn: true });
    await press('Log out');
    expect(await screen.findByText('HoReCa')).toBeOnTheScreen();
    expect(screen).toHavePathname('/welcome');
    expect(useSession.getState().token).toBeNull();
  });

  test('58. and the next person does not see your businesses', async () => {
    list([cafe]);
    await openApp({ loggedIn: true });
    await screen.findByText('Corner Café');
    await press('Log out');
    // The next person's list never arrives, so anything shown would be left over.
    server({
      'POST /auth/login': () => reply(200, { accessToken: 'other', user: { ...auth.user, id: 2 } }),
      'GET /businesses': () => new Promise(() => {}),
    });
    await press('Log in');
    await type('Email', 'other@horeca.test');
    await type('Password', 'long-enough');
    await press('Log in');
    expect(await screen.findByText('Choose business')).toBeOnTheScreen();
    expect(screen.queryByText('Corner Café')).not.toBeOnTheScreen();
  });
});

describe('Create business', () => {
  async function openForm() {
    list([]);
    await openApp({ loggedIn: true });
    await press('Create business');
  }

  test('59. a name is required', async () => {
    await openForm();
    await press('Create business');
    expect(await screen.findByText('Enter a business name')).toBeOnTheScreen();
    expect(requests()).toEqual(['GET /businesses']);
  });

  test('59. the name stops at 150 characters and the description at 1000', async () => {
    await openForm();
    expect((await screen.findByLabelText('Business name')).props.maxLength).toBe(150);
    expect(screen.getByLabelText('Description').props.maxLength).toBe(1000);
  });

  test('60. success selects the new business as its manager and opens Home', async () => {
    let sent: unknown;
    server({
      'GET /businesses': () => reply(200, []),
      'POST /businesses': (body) => ((sent = body), reply(201, cafe)),
    });
    await openApp({ loggedIn: true });
    await press('Create business');
    await type('Business name', '  Corner Café ');
    await press('Create business');
    expect(await screen.findByText('Corner Café')).toBeOnTheScreen();
    expect(screen).toHavePathname('/home');
    expect(sent).toEqual({ name: 'Corner Café' });
    expect(useSession.getState().business?.myRole).toBe('MANAGER');
  });
});
