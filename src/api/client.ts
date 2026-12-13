import { onlineManager } from '@tanstack/react-query';
import { useSession } from '@/store/session';
import type { Shortage } from './types';

// 10.0.2.2 is the host PC as seen from the Android emulator.
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:8080/api/v1';
const TIMEOUT_MS = 15_000;

export type ErrorKind = 'offline' | 'network' | 'credentials' | 'session' | 'forbidden' | 'invalid' | 'stock' | 'unknown';

type ErrorBody = {
  code?: string;
  message?: string;
  violations?: { field: string; message: string }[];
  details?: Shortage[];
};

export class ApiError extends Error {
  readonly fields: Record<string, string>;
  readonly shortages: Shortage[];

  constructor(
    readonly kind: ErrorKind,
    /** HTTP status, or 0 when there was no answer. */
    readonly status: number,
    body: ErrorBody = {},
  ) {
    super(body.message ?? '');
    this.fields = Object.fromEntries((body.violations ?? []).map((v) => [v.field, v.message]));
    this.shortages = kind === 'stock' ? (body.details ?? []) : [];
  }
}

function kindOf(status: number, code?: string): ErrorKind {
  if (code === 'INVALID_CREDENTIALS') return 'credentials';
  if (status === 401) return 'session';
  if (status === 403) return 'forbidden';
  if (code === 'VALIDATION_FAILED') return 'invalid';
  if (code === 'INSUFFICIENT_STOCK') return 'stock';
  return 'unknown';
}

type Options = { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown };

async function send(path: string, { method = 'GET', body }: Options, token: string | null) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(API_URL + path, {
      method,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? null : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : null),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { ok: response.ok, status: response.status, text: await response.text() };
  } catch {
    throw new ApiError('network', 0);
  } finally {
    clearTimeout(timer);
  }
}

// Never retries: a repeated POST could record a sale or stock change twice.
export async function api<T>(path: string, options: Options = {}): Promise<T> {
  // Sent without a connection it would only leave the person unsure whether it arrived.
  if (options.method && options.method !== 'GET' && !onlineManager.isOnline()) throw new ApiError('offline', 0);
  const token = useSession.getState().token;
  const { ok, status, text } = await send(path, options, token);

  let json: unknown;
  try {
    json = text ? JSON.parse(text) : undefined;
  } catch {
    if (ok) throw new ApiError('unknown', status);
  }
  if (ok) return json as T;

  const error = new ApiError(kindOf(status, (json as ErrorBody | undefined)?.code), status, json as ErrorBody | undefined);
  // Only the token in use can end the session; a late answer to an older one must not.
  if (error.kind === 'session' && token && token === useSession.getState().token) {
    await useSession.getState().expire();
  }
  throw error;
}

/** False only when the server clearly refused, so a sale or stock change is safe to send again. */
export function mayHaveBeenRecorded(error: unknown): boolean {
  return !(error instanceof ApiError && (error.kind === 'offline' || (error.status >= 400 && error.status < 500)));
}
