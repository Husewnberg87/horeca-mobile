// The web version. A browser has no encrypted storage, so this is weaker than on a phone.
const TOKEN = 'horeca.token';

export const tokens = {
  get: async () => localStorage.getItem(TOKEN),
  set: async (token: string) => localStorage.setItem(TOKEN, token),
  remove: async () => localStorage.removeItem(TOKEN),
};
