import { onlineManager } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import { ApiError } from '@/api/client';

/** What to tell the user about a failed request. Server messages are English only, so they are not shown. */
export function errorText(error: unknown, t: TFunction) {
  if (error instanceof ApiError) {
    if (error.kind === 'offline') return t('errors.notSent');
    if (error.kind === 'network') return t(onlineManager.isOnline() ? 'errors.network' : 'errors.offlineHint');
    if (error.kind === 'forbidden') return t('errors.forbiddenHint');
  }
  return t('errors.generic');
}
