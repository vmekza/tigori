import mongoose, {
  Schema,
  Types,
  type Model,
  type HydratedDocument,
} from 'mongoose';

export type TeamAttrs = {
  coachId: Types.ObjectId;
  name: string;
  sport: string;
  ageGroup?: string;
  joinCode: string;
};

export type TeamDoc = HydratedDocument<TeamAttrs>;

const TeamSchema = new Schema<TeamAttrs>(
  {
    coachId: {
      type: Schema.Types.ObjectId,
      ref: 'Coach',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    sport: { type: String, required: true, trim: true, default: 'ice_hockey' },
    ageGroup: { type: String, trim: true },
    joinCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
  },
  { timestamps: true }
);

export const Team: Model<TeamAttrs> =
  (mongoose.models.Team as Model<TeamAttrs>) ||
  mongoose.model<TeamAttrs>('Team', TeamSchema);
