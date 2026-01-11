import mongoose, { Schema, type HydratedDocument, type Model } from 'mongoose';

export type CoachAttrs = {
  email: string;
  passwordHash: string;
  name?: string;
};

export type CoachDoc = HydratedDocument<CoachAttrs>;

const CoachSchema = new Schema<CoachAttrs>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true },
    name: { type: String, trim: true, minlength: 2, maxlength: 60 },
  },
  { timestamps: true }
);

export const Coach: Model<CoachAttrs> =
  (mongoose.models.Coach as Model<CoachAttrs>) ||
  mongoose.model<CoachAttrs>('Coach', CoachSchema);
