// Adds to app.json what depends on how the app is being built.

/** A release build has no dev server to fall back on, so a wrong address would only show up on the phone. */
module.exports = ({ config }) => {
  // Read through a variable: written out in full, Expo's tooling would fill EXPO_PUBLIC_ values in ahead of time.
  const { env } = process;
  if (env.NODE_ENV !== 'production') return config;

  const url = env.EXPO_PUBLIC_API_URL;
  const allowHttp = env.ALLOW_HTTP === '1';
  if (!url) throw new Error('Set EXPO_PUBLIC_API_URL to the address of the server before making a release build.');
  if (url.startsWith('https://')) return config;
  // For a demo against a computer on the same network. Phones block plain HTTP unless the app asks for it.
  if (allowHttp && url.startsWith('http://')) {
    return { ...config, plugins: [...config.plugins, ['expo-build-properties', { android: { usesCleartextTraffic: true } }]] };
  }
  throw new Error('EXPO_PUBLIC_API_URL must start with https:// (or set ALLOW_HTTP=1 for a demo build over plain HTTP).');
};
