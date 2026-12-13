import { router, type Href } from 'expo-router';

/** Closes a finished form. */
export const leave = (fallback: Href) => (router.canGoBack() ? router.back() : router.replace(fallback));
