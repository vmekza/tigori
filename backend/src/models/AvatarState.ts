import mongoose, {
  Schema,
  type Model,
  type HydratedDocument,
  Types,
} from 'mongoose';

export type SkillKey = 'skating' | 'stamina' | 'stickSkills' | 'focus';

export type AvatarSkills = {
  skating: number;
  stamina: number;
  stickSkills: number;
  focus: number;
};

export type AvatarStateAttrs = {
  playerId: Types.ObjectId;
  pointsTotal: number;
  pointsAvailable: number;
  level: number;
  eggStage: number;

  // points spent on egg tapping
  eggSpent: number;

  // points spent AFTER hatch (bear taps)
  avatarSpent: number;

  // which skill will receive points when tapping bear
  activeSkill: SkillKey;

  skills: AvatarSkills;
};

export type AvatarStateDoc = HydratedDocument<AvatarStateAttrs>;

const AvatarStateSchema = new Schema<AvatarStateAttrs>(
  {
    playerId: {
      type: Schema.Types.ObjectId,
      ref: 'Player',
      required: true,
      unique: true,
      index: true,
    },

    pointsTotal: { type: Number, default: 0 },
    pointsAvailable: { type: Number, default: 0 },
    level: { type: Number, default: 0 },
    eggStage: { type: Number, default: 0 },

    eggSpent: { type: Number, default: 0 },
    avatarSpent: { type: Number, default: 0 },

    activeSkill: {
      type: String,
      enum: ['skating', 'stamina', 'stickSkills', 'focus'],
      default: 'skating',
    },

    skills: {
      skating: { type: Number, default: 2 },
      stamina: { type: Number, default: 2 },
      stickSkills: { type: Number, default: 2 },
      focus: { type: Number, default: 2 },
    },
  },
  { timestamps: true },
);

export const AvatarState: Model<AvatarStateAttrs> =
  (mongoose.models.AvatarState as Model<AvatarStateAttrs>) ||
  mongoose.model<AvatarStateAttrs>('AvatarState', AvatarStateSchema);
