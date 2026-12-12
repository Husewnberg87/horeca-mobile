import { useEffect } from 'react';
import { AppState } from 'react-native';
import EventSource from 'react-native-sse';
import { API_URL } from '@/api/client';
import { useSession } from '@/store/session';
import { useBusinessScope, useRefreshBusiness } from './queries';

/** Live alerts while the app is in the foreground. The backend has no push notifications. */
export function useLiveAlerts() {
  const token = useSession((s) => s.token);
  const { id } = useBusinessScope();
  const refresh = useRefreshBusiness();

  useEffect(() => {
    if (!token || id === undefined) return;
    let source: EventSource<'notification'> | null = null;
    const open = () => {
      if (source) return;
      source = new EventSource<'notification'>(`${API_URL}/businesses/${id}/notifications/stream`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      source.addEventListener('notification', () => void refresh());
    };
    const close = () => {
      source?.removeAllEventListeners();
      source?.close();
      source = null;
    };
    open();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        open();
        void refresh();
      } else close();
    });
    return () => {
      sub.remove();
      close();
    };
    // refresh changes identity every render; token and business are what reopen the stream.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, id]);
}
