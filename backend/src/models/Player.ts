import mongoose, {
  Schema,
  Types,
  type Model,
  type HydratedDocument,
} from 'mongoose';

export type PlayerAttrs = {
  teamId: Types.ObjectId;
  firstName: string;
  lastName: string;
  pinHash: string;

  avatarAnimal?: string;
  hasSelectedEgg: boolean;
  hasHatched: boolean;
};

export type PlayerDoc = HydratedDocument<PlayerAttrs>;

const PlayerSchema = new Schema<PlayerAttrs>(
  {
    teamId: {
      type: Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
      index: true,
    },
    firstName: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 40,
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 40,
    },

    pinHash: { type: String, required: true },

    avatarAnimal: { type: String, trim: true },
    hasSelectedEgg: { type: Boolean, default: false },
    hasHatched: { type: Boolean, default: false },
  },
  { timestamps: true },
);

// does not allow to create 2 the same players in one team
PlayerSchema.index({ teamId: 1, firstName: 1, lastName: 1 }, { unique: true });

export const Player: Model<PlayerAttrs> =
  (mongoose.models.Player as Model<PlayerAttrs>) ||
  mongoose.model<PlayerAttrs>('Player', PlayerSchema);
