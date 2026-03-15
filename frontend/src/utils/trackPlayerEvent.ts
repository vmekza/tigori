import * as SecureStore from 'expo-secure-store';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

type FrontEvent =
  | 'home_opened'
  | 'checkin_opened'
  | 'stats_opened'
  | 'profile_opened';

export async function trackPlayerEvent(
  eventType: FrontEvent,
  screen?: string,
  meta?: Record<string, unknown>,
) {
  try {
    const token = await SecureStore.getItemAsync('token');
    if (!token || !API_URL) return;

    await fetch(`${API_URL}/player/analytics/event`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        eventType,
        screen,
        meta,
      }),
    });
  } catch {
    // ignore analytics errors
  }
}
