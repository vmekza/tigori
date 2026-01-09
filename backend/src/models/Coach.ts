import mongoose, { Schema } from 'mongoose';

const CoachSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },

    name: {
      type: String,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
  },
  { timestamps: true }
);

export const Coach =
  mongoose.models.Coach || mongoose.model('Coach', CoachSchema);
