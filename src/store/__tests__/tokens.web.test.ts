// Browsers have no secure storage; the web version keeps the login token in the page's own storage.
import { tokens } from '../tokens.web';

const saved = new Map<string, string>();
beforeAll(() => {
  Object.defineProperty(global, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => saved.get(k) ?? null,
      setItem: (k: string, v: string) => void saved.set(k, v),
      removeItem: (k: string) => void saved.delete(k),
    },
  });
});

test('keeps, returns and forgets the token', async () => {
  expect(await tokens.get()).toBeNull();
  await tokens.set('abc');
  expect(await tokens.get()).toBe('abc');
  await tokens.remove();
  expect(await tokens.get()).toBeNull();
});
