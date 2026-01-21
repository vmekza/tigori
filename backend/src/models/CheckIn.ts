import mongoose, {
  Schema,
  Types,
  type Model,
  type HydratedDocument,
} from 'mongoose';

export type CheckInAttrs = {
  playerId: Types.ObjectId;
  teamId: Types.ObjectId;
  dateKey: string;
  sleepQuality: number;
  stressLoad: number;
  energy: number;
};

export type CheckInDoc = HydratedDocument<CheckInAttrs>;

const CheckInSchema = new Schema<CheckInAttrs>(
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
      required: true,
      index: true,
    },
    dateKey: { type: String, required: true },

    sleepQuality: { type: Number, required: true },
    stressLoad: { type: Number, required: true },
    energy: { type: Number, required: true },
  },
  { timestamps: true },
);

// one check-in per day
CheckInSchema.index({ playerId: 1, dateKey: 1 }, { unique: true });

export const CheckIn: Model<CheckInAttrs> =
  (mongoose.models.CheckIn as Model<CheckInAttrs>) ||
  mongoose.model<CheckInAttrs>('CheckIn', CheckInSchema);
