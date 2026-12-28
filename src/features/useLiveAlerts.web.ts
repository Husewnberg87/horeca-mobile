import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useSession } from '@/store/session';

const CHECK_MS = 60_000;

/**
 * The web version's alerts. The free web hosting limits requests and cuts the live connection the
 * phone app uses, so this asks once a minute, and only while the page is visible.
 */
export function useLiveAlerts() {
  const token = useSession((s) => s.token);
  const id = useSession((s) => s.business?.id);
  const client = useQueryClient();

  useEffect(() => {
    if (!token || id === undefined) return;
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      const count = () => client.getQueryData<{ unread: number }>([id, 'unread'])?.unread;
      const before = count();
      await client.refetchQueries({ queryKey: [id, 'unread'] });
      const now = count();
      // An alert means stock changed too, so the rest of this business is loaded again.
      if (before !== undefined && now !== undefined && now > before) {
        void client.invalidateQueries({ queryKey: [id], predicate: (q) => q.queryKey[1] !== 'unread' });
      }
    };
    const timer = setInterval(() => void check(), CHECK_MS);
    return () => clearInterval(timer);
  }, [token, id, client]);
}
