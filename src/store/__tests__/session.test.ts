import * as SecureStore from 'expo-secure-store';
import { api } from '@/api/client';
import type { Auth, Business } from '@/api/types';
import { fetchMock, serverError } from '../../../test/fakes';
import { useSession } from '../session';

const auth = (id: number, token: string): Auth => ({
  accessToken: token,
  user: { id, email: `user${id}@horeca.test`, fullName: `User ${id}` },
});
const cafe: Business = { id: 3, name: 'Corner Café', myRole: 'MANAGER' };
const state = () => useSession.getState();
const storedToken = () => SecureStore.getItemAsync('horeca.token');

/** Forget everything in memory, as closing the app does, then start it again. */
async function restart() {
  useSession.setState({ ready: false, token: null, user: null, business: null, expired: false });
  await state().restore();
}

async function loggedInAtCafe() {
  await state().signIn(auth(1, 'first'));
  await state().setBusiness(cafe);
}

beforeEach(async () => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock;
  await state().signOut();
});

describe('Login session', () => {
  test('28. the token is stored securely and survives a restart', async () => {
    await loggedInAtCafe();
    expect(await storedToken()).toBe('first');
    await restart();
    expect(state()).toMatchObject({ ready: true, token: 'first', business: cafe, user: { id: 1 } });
  });

  test('29. a rejected token marks the session expired and deletes the token', async () => {
    await loggedInAtCafe();
    fetchMock.mockResolvedValue(serverError(401, 'UNAUTHORIZED'));
    await expect(api('/businesses')).rejects.toMatchObject({ kind: 'session' });
    expect(state()).toMatchObject({ token: null, expired: true });
    expect(await storedToken()).toBeNull();
  });

  test('29. a late rejection of an old token leaves the new login alone', async () => {
    await state().signIn(auth(1, 'first'));
    fetchMock.mockImplementation(async () => {
      await state().signIn(auth(1, 'second'));
      return serverError(401, 'UNAUTHORIZED');
    });
    await expect(api('/businesses')).rejects.toMatchObject({ kind: 'session' });
    expect(state()).toMatchObject({ token: 'second', expired: false });
  });

  test('30. the same person logging in again gets the chosen business back, even after a restart', async () => {
    await loggedInAtCafe();
    await state().expire();
    await restart();
    await state().signIn(auth(1, 'second'));
    expect(state()).toMatchObject({ token: 'second', business: cafe, expired: false });
  });

  test('31. a different person does not get the previous business', async () => {
    await loggedInAtCafe();
    await state().expire();
    await state().signIn(auth(2, 'other'));
    expect(state().business).toBeNull();
  });

  test('32. logging out removes the token and the business', async () => {
    await loggedInAtCafe();
    await state().signOut();
    expect(await storedToken()).toBeNull();
    await restart();
    expect(state()).toMatchObject({ token: null, user: null, business: null });
  });
});
