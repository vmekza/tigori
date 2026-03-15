import { Types } from 'mongoose';
import {
  AnalyticsEvent,
  type AnalyticsEventType,
} from '../models/AnalyticsEvent';
import { logEvent } from '../utils/logger';

export async function trackPlayerEvent(params: {
  playerId: string;
  teamId?: string;
  eventType: AnalyticsEventType;
  source: 'backend' | 'frontend';
  screen?: string;
  meta?: Record<string, unknown>;
}) {
  const { playerId, teamId, eventType, source, screen, meta } = params;

  try {
    console.log('trackPlayerEvent called:', {
      playerId,
      teamId,
      eventType,
      source,
      screen,
      meta,
    });

    if (!Types.ObjectId.isValid(playerId)) {
      console.log('Invalid playerId:', playerId);
      return;
    }

    const payload: any = {
      playerId: new Types.ObjectId(playerId),
      eventType,
      source,
    };

    if (teamId) {
      if (!Types.ObjectId.isValid(teamId)) {
        console.log('Invalid teamId:', teamId);
      } else {
        payload.teamId = new Types.ObjectId(teamId);
      }
    }

    if (screen) payload.screen = screen;
    if (meta) payload.meta = meta;

    console.log('Analytics payload before save:', payload);

    const saved = await AnalyticsEvent.create(payload);

    console.log('Analytics saved OK:', saved._id.toString());
  } catch (err: any) {
    console.log('Analytics save FAILED:', err);
    logEvent('warn', 'analytics_write_failed', {
      eventType,
      playerId,
      error: err?.message ?? 'unknown_error',
    });
  }
}
