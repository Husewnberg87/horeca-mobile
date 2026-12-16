// Where the login token is kept: the phone's encrypted storage.
import * as SecureStore from 'expo-secure-store';

const TOKEN = 'horeca.token';

export const tokens = {
  get: () => SecureStore.getItemAsync(TOKEN),
  set: (token: string) => SecureStore.setItemAsync(TOKEN, token),
  remove: () => SecureStore.deleteItemAsync(TOKEN),
};
