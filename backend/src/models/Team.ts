import mongoose, { Schema } from 'mongoose';

const TeamSchema = new Schema(
  {
    coachId: {
      type: Schema.Types.ObjectId,
      ref: 'Coach',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },

    sport: {
      type: String,
      required: true,
      trim: true,
      default: 'ice_hockey',
    },

    ageGroup: {
      type: String,
      trim: true,
    },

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

export const Team = mongoose.models.Team || mongoose.model('Team', TeamSchema);
