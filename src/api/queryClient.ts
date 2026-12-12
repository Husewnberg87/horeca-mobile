import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './client';

const temporary = (error: unknown) => error instanceof ApiError && (error.kind === 'network' || error.status >= 500);

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { networkMode: 'always', retry: (failures, error) => failures < 1 && temporary(error) },
      // 'always' also stops a change made offline from being queued and sent later.
      mutations: { networkMode: 'always', retry: false },
    },
  });
