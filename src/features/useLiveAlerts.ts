import { useQueryClient } from '@tanstack/react-query';
import { fetch } from 'expo/fetch';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { API_URL } from '@/api/client';
import { useSession } from '@/store/session';

const RETRY_MS = 3000;

/** Listens for new alerts while the app is open. The backend has no push notifications. */
export function useLiveAlerts() {
  const token = useSession((s) => s.token);
  const id = useSession((s) => s.business?.id);
  const client = useQueryClient();

  useEffect(() => {
    if (!token || id === undefined) return;
    let connection: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // An alert means stock changed too, so everything of this business is loaded again.
    const refresh = () => void client.invalidateQueries({ queryKey: [id] });

    const close = () => {
      clearTimeout(timer);
      connection?.abort();
      connection = undefined;
    };

    const open = async (again: boolean) => {
      close();
      const current = new AbortController();
      connection = current;
      try {
        const response = await fetch(`${API_URL}/businesses/${id}/notifications/stream`, {
          headers: { Accept: 'text/event-stream', Authorization: `Bearer ${token}` },
          signal: current.signal,
        });
        // A refusal will not change by asking again.
        if (response.status >= 400 && response.status < 500) return;
        if (!response.ok || !response.body) throw new Error('No stream');
        // Anything may have happened while there was no connection.
        if (again) refresh();
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let text = '';
        while (!current.signal.aborted) {
          const { done, value } = await reader.read();
          if (done) break;
          const events = (text + decoder.decode(value, { stream: true })).split(/\r?\n\r?\n/);
          text = events.pop() ?? '';
          if (events.some((event) => /^event: ?notification$/m.test(event))) refresh();
        }
      } catch {
        // Dropped or unreachable: tried again below.
      }
      if (!current.signal.aborted) timer = setTimeout(() => void open(true), RETRY_MS);
    };

    void open(false);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void open(true);
      else close();
    });
    return () => {
      subscription.remove();
      close();
    };
  }, [token, id, client]);
}
