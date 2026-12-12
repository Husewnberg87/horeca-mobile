import { useSession } from '@/store/session';
import type { Shortage } from './types';

// 10.0.2.2 is the host PC as seen from the Android emulator.
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:8080/api/v1';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly violations: { field: string; message: string }[] = [],
    readonly shortages: Shortage[] = [],
  ) {
    super(message);
  }
}

export function toApiError(status: number, body: any): ApiError {
  const shortages = body?.code === 'INSUFFICIENT_STOCK' ? (body.details ?? []) : [];
  return new ApiError(status, body?.code ?? 'UNKNOWN', body?.message ?? '', body?.violations ?? [], shortages);
}

type Options = { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown };

// No automatic retries here: a repeated POST could record a sale or stock change twice.
export async function api<T>(path: string, { method = 'GET', body }: Options = {}): Promise<T> {
  const token = useSession.getState().token;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? null : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : null),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'NETWORK', '');
  } finally {
    clearTimeout(timer);
  }
  const text = await res.text();
  let json: any;
  try {
    json = text ? JSON.parse(text) : undefined;
  } catch {
    json = undefined;
  }
  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith('/auth/')) useSession.getState().expire();
    throw toApiError(res.status, json);
  }
  return json as T;
}
