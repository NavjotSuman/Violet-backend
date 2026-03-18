import { Schema, model, Document, Types } from 'mongoose';

// ── Sub-document types ────────────────────────────────────────────────────────
export interface IPhoto {
  url: string;
  cloudinaryId: string;
  isPrimary: boolean;
}

// ── Main interface — grows with each step ─────────────────────────────────────
export interface IUser extends Document {
  _id: Types.ObjectId;
  phone: string;
  phoneVerified: boolean;
  isDeleted: boolean;
  setupStep: number;       // 0 = registered | 1 = photos | 2 = basic info | ... | 6 = done
  setupComplete: boolean;

  // Step 1.3 — Photos
  photos: IPhoto[];

  createdAt: Date;
  updatedAt: Date;
}

// ── Schema ────────────────────────────────────────────────────────────────────
const PhotoSchema = new Schema<IPhoto>(
  {
    url:           { type: String, required: true },
    cloudinaryId:  { type: String, required: true },
    isPrimary:     { type: Boolean, default: false },
  },
  { _id: false },
);

const UserSchema = new Schema<IUser>(
  {
    phone:         { type: String, required: true, unique: true, trim: true },
    phoneVerified: { type: Boolean, default: false },
    isDeleted:     { type: Boolean, default: false },
    setupStep:     { type: Number, default: 0 },
    setupComplete: { type: Boolean, default: false },

    // Step 1.3
    photos:        { type: [PhotoSchema], default: [] },
  },
  { timestamps: true },
);

export default model<IUser>('User', UserSchema);
