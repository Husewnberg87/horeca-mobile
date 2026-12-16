/// <reference types="node" />
import { createHash } from 'crypto';
import { existsSync, readFileSync } from 'fs';
import { router } from 'expo-router';
import { act, screen } from 'expo-router/testing-library';
import { cafe, openApp, resetApp, server } from '../../test/app';

// On a phone the build fills this in from app.json. The test stand-in leaves it empty.
jest.mock('expo-constants', () => {
  const actual = jest.requireActual('expo-constants');
  return { __esModule: true, ...actual, default: { ...actual.default, expoConfig: require('../../app.json').expo } };
});

const root = `${__dirname}/../..`;
const base = require('../../app.json').expo;

/** The app's configuration as a build would see it, with these environment variables. */
function configFor(env: Record<string, string | undefined>) {
  const before = { ...process.env };
  for (const [name, value] of Object.entries({ EXPO_PUBLIC_API_URL: undefined, ALLOW_HTTP: undefined, ...env })) {
    if (value === undefined) delete process.env[name];
    else Object.assign(process.env, { [name]: value });
  }
  try {
    // Loaded here, after the environment is set.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('../../app.config.js')({ config: base });
  } finally {
    process.env = before;
  }
}

describe('270. a release build needs a safe server address', () => {
  const release = { NODE_ENV: 'production' };

  test('stops when there is none', () => {
    expect(() => configFor(release)).toThrow('Set EXPO_PUBLIC_API_URL');
  });

  test('stops when it is not HTTPS', () => {
    expect(() => configFor({ ...release, EXPO_PUBLIC_API_URL: 'http://192.168.0.5:8080/api/v1' })).toThrow('must start with https://');
  });

  test('builds with an HTTPS address', () => {
    expect(configFor({ ...release, EXPO_PUBLIC_API_URL: 'https://api.example.test/api/v1' }).name).toBe('HoReCa');
  });

  test('a demo build can ask for plain HTTP, and only then does the phone allow it', () => {
    const cleartext = (config: any) =>
      config.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-build-properties')?.[1].android.usesCleartextTraffic ?? false;
    const demo = configFor({ ...release, ALLOW_HTTP: '1', EXPO_PUBLIC_API_URL: 'http://192.168.0.5:8080/api/v1' });
    expect(cleartext(demo)).toBe(true);
    expect(cleartext(configFor({ ...release, EXPO_PUBLIC_API_URL: 'https://api.example.test/api/v1' }))).toBe(false);
  });

  test('the web build may use addresses on its own server, a phone build may not', () => {
    const own = { ...release, EXPO_PUBLIC_API_URL: '/proxy/api/v1', EXPO_PUBLIC_AI_URL: '/proxy/ai' };
    expect(() => configFor({ ...own, WEB_BUILD: '1' })).not.toThrow();
    expect(() => configFor(own)).toThrow('must start with https://');
  });

  test('development needs no address', () => {
    expect(() => configFor({ NODE_ENV: 'development' })).not.toThrow();
  });
});

describe("271. the app's own identity", () => {
  test('has its name and ID', () => {
    expect(base.name).toBe('HoReCa');
    expect(base.android.package).toBe('app.horeca.mobile');
    expect(base.ios.bundleIdentifier).toBe('app.horeca.mobile');
  });

  test('shows none of the Expo template artwork', () => {
    const template: Record<string, string> = {
      'icon.png': '7a667804bb80a6a424a5daf18a2599c4f32237cf06fe78fc0de45dbb09e0eccf',
      'android-icon-foreground.png': '9e3d0315a33c6799de601dd34cd8bf8cc3a8d16f3bf75592baec2ceb7240b391',
      'splash-icon.png': '27b060a757a29038c9618586baa0ba3894dbe60d084c6059df497ff429c2d92f',
      'favicon.png': 'a4e030697a7571b3e95d31860e4da55d2f98e5e861e2b55e414f45a8556828ba',
    };
    for (const [file, hash] of Object.entries(template)) {
      expect([file, createHash('sha256').update(readFileSync(`${root}/assets/images/${file}`)).digest('hex') === hash]).toEqual([file, false]);
    }
    for (const gone of ['expo.icon', 'images/react-logo.png', 'images/expo-logo.png', 'images/expo-badge.png']) {
      expect([gone, existsSync(`${root}/assets/${gone}`)]).toEqual([gone, false]);
    }
  });
});

test('272. Profile shows the app version', async () => {
  await resetApp();
  server({});
  await openApp({ business: cafe });
  await screen.findByTestId('tab-more');
  await act(async () => router.push('/profile'));
  expect(await screen.findByText(`Version ${base.version}`)).toBeTruthy();
});
