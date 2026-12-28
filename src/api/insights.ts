// The AI service: a second server, separate from the ERP. See docs/ai and the README.
import { useSession } from '@/store/session';

export interface Insights {
  method: 'none' | 'average' | 'weekday' | 'model';
  history_days: number;
  daily_forecast: { date: string; quantity: number }[];
  days_left: number | null;
  unusual_use: { is_unusual: boolean; percent: number | null } | null;
  suggested_purchase: number | null;
}

// The first answer for an item trains a model, and free hosts may have to wake up first. The service itself
// waits up to 90 seconds for each ERP request.
const TIMEOUT_MS = 120_000;

/** Empty when this build has no AI service. */
export const aiUrl = () => (process.env.EXPO_PUBLIC_AI_URL ?? '').replace(/\/+$/, '');

/**
 * Unlike `api`, a failure here never ends the session: the forecast is an extra,
 * and only the ERP decides whether someone is still logged in.
 */
export async function fetchInsights(businessId: number, itemId: number): Promise<Insights> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${aiUrl()}/businesses/${businessId}/items/${itemId}/intelligence?target_days=7&lead_days=1`, {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json', Authorization: `Bearer ${useSession.getState().token}` },
    });
    if (!response.ok) throw new Error(`AI service answered ${response.status}`);
    const json = JSON.parse(await response.text()) as Insights;
    if (!Array.isArray(json.daily_forecast)) throw new Error('Unexpected answer from the AI service');
    return json;
  } finally {
    clearTimeout(timer);
  }
}
