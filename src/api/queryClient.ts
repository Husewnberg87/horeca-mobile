import { MutationCache, QueryClient } from '@tanstack/react-query';
import { useSession } from '@/store/session';
import { api, ApiError } from './client';
import type { Business } from './types';

const temporary = (error: unknown) => error instanceof ApiError && (error.kind === 'network' || error.status >= 500);

/** A refusal can mean that someone changed this person's role since the app last asked. */
async function refreshRole(error: unknown) {
  const { business } = useSession.getState();
  if (!(error instanceof ApiError) || error.kind !== 'forbidden' || !business) return;
  try {
    const now = await api<Business>(`/businesses/${business.id}`);
    await useSession.getState().setBusiness({ ...business, name: now.name, myRole: now.myRole });
  } catch {
    // The refusal itself is already on screen.
  }
}

export const createQueryClient = () =>
  new QueryClient({
    mutationCache: new MutationCache({ onError: (error) => void refreshRole(error) }),
    defaultOptions: {
      queries: { networkMode: 'always', refetchOnReconnect: true, retry: (failures, error) => failures < 1 && temporary(error) },
      // 'always' also stops a change made offline from being queued and sent later.
      mutations: { networkMode: 'always', retry: false },
    },
  });
