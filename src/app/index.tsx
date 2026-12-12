import { router } from 'expo-router';
import { useEffect } from 'react';
import { useSession } from '@/store/session';

/** The app lands here on start and whenever login state changes, then moves on. */
export default function Index() {
  const { token, business, expired } = useSession();
  const target = !token ? (expired ? '/login' : '/welcome') : business ? '/home' : '/businesses';

  // Deferred because the navigator has not yet registered the newly allowed screens when this
  // effect runs. <Redirect> navigates too early and is silently dropped.
  useEffect(() => {
    const timer = setTimeout(() => router.replace(target), 0);
    return () => clearTimeout(timer);
  }, [target]);

  return null;
}
