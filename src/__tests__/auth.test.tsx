import { screen, waitFor } from 'expo-router/testing-library';
import { useSession } from '@/store/session';
import { fetchMock, reply, serverError } from '../../test/fakes';
import { auth, cafe, openApp, press, requests, resetApp, server, type } from '../../test/app';

beforeEach(resetApp);

async function openFrom(button: 'Create account' | 'Log in') {
  await openApp();
  await press(button);
}

async function fillRegister({ name = 'Elena Rostova', email = 'elena@horeca.test', password = 'long-enough' } = {}) {
  await type('Full name', name);
  await type('Email', email);
  await type('Password', password);
  await press('Create account');
}

async function fillLogin(email = 'elena@horeca.test', password = 'long-enough') {
  await type('Email', email);
  await type('Password', password);
  await press('Log in');
}

describe('Create account', () => {
  test.each([
    [{ name: '  ' }, 'Enter your full name'],
    [{ email: 'elena' }, 'Enter a valid email'],
    [{ password: '1234567' }, '8 to 72 characters'],
    [{ password: 'x'.repeat(73) }, '8 to 72 characters'],
  ])('44. a wrong field gets a message and nothing is sent', async (wrong, message) => {
    await openFrom('Create account');
    await fillRegister(wrong);
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(requests()).toEqual([]);
  });

  test('45. success logs you in and opens Choose business', async () => {
    let sent: unknown;
    server({
      'POST /auth/register': (body) => ((sent = body), reply(201, auth)),
      'GET /businesses': () => reply(200, []),
    });
    await openFrom('Create account');
    await fillRegister({ email: '  elena@horeca.test ' });
    expect(await screen.findByText('Choose business')).toBeOnTheScreen();
    expect(screen).toHavePathname('/businesses');
    expect(sent).toEqual({ fullName: 'Elena Rostova', email: 'elena@horeca.test', password: 'long-enough' });
    expect(useSession.getState().token).toBe('token');
  });

  test('46. an email that already has an account says so', async () => {
    server({ 'POST /auth/register': () => serverError(409, 'DATA_CONFLICT') });
    await openFrom('Create account');
    await fillRegister();
    expect(await screen.findByText('An account with this email already exists')).toBeOnTheScreen();
  });
});

describe('Log in', () => {
  test('47. an email and password are required', async () => {
    await openFrom('Log in');
    await press('Log in');
    expect(await screen.findByText('Enter a valid email')).toBeOnTheScreen();
    expect(screen.getByText('Enter your password')).toBeOnTheScreen();
    expect(requests()).toEqual([]);
  });

  test('48. success opens Choose business', async () => {
    server({ 'POST /auth/login': () => reply(200, auth), 'GET /businesses': () => reply(200, []) });
    await openFrom('Log in');
    await fillLogin();
    expect(await screen.findByText('Choose business')).toBeOnTheScreen();
  });

  test('48. or Home if your business is remembered', async () => {
    server({ 'POST /auth/login': () => reply(200, auth) });
    await useSession.getState().signIn(auth);
    await useSession.getState().setBusiness(cafe);
    await useSession.getState().expire();
    useSession.setState({ ready: false, user: null, business: null, expired: false });
    await openFrom('Log in');
    await fillLogin();
    expect(await screen.findByText('Corner Café')).toBeOnTheScreen();
    expect(screen).toHavePathname('/home');
  });

  test('49. a wrong email or password says so and keeps what you typed', async () => {
    server({ 'POST /auth/login': () => serverError(401, 'INVALID_CREDENTIALS') });
    await openFrom('Log in');
    await fillLogin('elena@horeca.test', 'wrong-one');
    expect(await screen.findByText('Wrong email or password')).toBeOnTheScreen();
    expect(screen.getByLabelText('Email').props.value).toBe('elena@horeca.test');
    expect(screen.getByLabelText('Password').props.value).toBe('wrong-one');
  });

  test('50. "Show" reveals the password and "Hide" masks it again', async () => {
    await openFrom('Log in');
    const password = () => screen.getByLabelText('Password');
    await screen.findByLabelText('Password');
    expect(password().props.secureTextEntry).toBe(true);
    await press('Show');
    expect(password().props.secureTextEntry).toBe(false);
    await press('Hide');
    expect(password().props.secureTextEntry).toBe(true);
  });

  test('51. an expired session opens Log in and explains why', async () => {
    server({ 'GET /businesses': () => serverError(401, 'UNAUTHORIZED') });
    await openApp({ loggedIn: true });
    expect(await screen.findByText('Your session ended. Please log in again.')).toBeOnTheScreen();
    expect(screen).toHavePathname('/login');
  });

  test('51. and the back arrow still leads to Welcome', async () => {
    server({ 'GET /businesses': () => serverError(401, 'UNAUTHORIZED') });
    await openApp({ loggedIn: true });
    await screen.findByText('Your session ended. Please log in again.');
    await press('Back');
    expect(screen).toHavePathname('/welcome');
  });

  test('52. the button cannot be pressed again while a request is running', async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    await openFrom('Log in');
    await fillLogin();
    const button = () => screen.getByRole('button', { name: 'Log in' });
    await waitFor(() => expect(button()).toBeDisabled());
    await press('Log in');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test('53. with no connection it says so, and you can try again', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    await openFrom('Log in');
    await fillLogin();
    expect(await screen.findByText('Cannot reach the server.')).toBeOnTheScreen();
    server({ 'POST /auth/login': () => reply(200, auth), 'GET /businesses': () => reply(200, []) });
    await press('Log in');
    expect(await screen.findByText('Choose business')).toBeOnTheScreen();
  });
});
