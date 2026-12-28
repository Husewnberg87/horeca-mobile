// Adds to app.json what depends on how the app is being built.

/** A release build has no dev server to fall back on, so a wrong address would only show up on the phone. */
module.exports = ({ config }) => {
  // Read through a variable: written out in full, Expo's tooling would fill EXPO_PUBLIC_ values in ahead of time.
  const { env } = process;
  if (env.NODE_ENV !== 'production') return config;

  if (!env.EXPO_PUBLIC_API_URL) throw new Error('Set EXPO_PUBLIC_API_URL to the address of the server before making a release build.');

  let plain = false;
  // The AI address may be left out; then the app has no forecasts.
  for (const name of ['EXPO_PUBLIC_API_URL', 'EXPO_PUBLIC_AI_URL']) {
    const url = env[name];
    if (!url || url.startsWith('https://')) continue;
    // The web version asks its own server, which passes the request on (src/api/relay.ts).
    if (env.WEB_BUILD === '1' && url.startsWith('/')) continue;
    // For a demo against a computer on the same network. Phones block plain HTTP unless the app asks for it.
    if (env.ALLOW_HTTP !== '1' || !url.startsWith('http://')) {
      throw new Error(`${name} must start with https:// (or set ALLOW_HTTP=1 for a demo build over plain HTTP).`);
    }
    plain = true;
  }
  if (!plain) return config;
  return { ...config, plugins: [...config.plugins, ['expo-build-properties', { android: { usesCleartextTraffic: true } }]] };
};
