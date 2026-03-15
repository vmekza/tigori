import mongoose, {
  Schema,
  Types,
  type Model,
  type HydratedDocument,
} from 'mongoose';

export type AnalyticsEventType =
  | 'player_joined_team'
  | 'player_logged_in'
  | 'egg_selected'
  | 'checkin_submitted'
  | 'avatar_hatched'
  | 'avatar_customized'
  | 'home_opened'
  | 'checkin_opened'
  | 'stats_opened'
  | 'profile_opened';

export type AnalyticsEventAttrs = {
  playerId: Types.ObjectId;
  teamId?: Types.ObjectId;
  eventType: AnalyticsEventType;
  source: 'backend' | 'frontend';
  screen?: string;
  meta?: Record<string, unknown>;
};

export type AnalyticsEventDoc = HydratedDocument<AnalyticsEventAttrs>;

const AnalyticsEventSchema = new Schema<AnalyticsEventAttrs>(
  {
    playerId: {
      type: Schema.Types.ObjectId,
      ref: 'Player',
      required: true,
      index: true,
    },
    teamId: {
      type: Schema.Types.ObjectId,
      ref: 'Team',
      required: false,
      index: true,
    },
    eventType: {
      type: String,
      required: true,
      enum: [
        'player_joined_team',
        'player_logged_in',
        'egg_selected',
        'checkin_submitted',
        'avatar_hatched',
        'avatar_customized',
        'home_opened',
        'checkin_opened',
        'stats_opened',
        'profile_opened',
      ],
      index: true,
    },
    source: {
      type: String,
      required: true,
      enum: ['backend', 'frontend'],
    },
    screen: {
      type: String,
      required: false,
    },
    meta: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true },
);

AnalyticsEventSchema.index({ createdAt: -1 });
AnalyticsEventSchema.index({ playerId: 1, eventType: 1, createdAt: -1 });
AnalyticsEventSchema.index({ teamId: 1, eventType: 1, createdAt: -1 });

export const AnalyticsEvent: Model<AnalyticsEventAttrs> =
  (mongoose.models.AnalyticsEvent as Model<AnalyticsEventAttrs>) ||
  mongoose.model<AnalyticsEventAttrs>('AnalyticsEvent', AnalyticsEventSchema);
