import { Schema, model, Document, Types } from 'mongoose';

// Grows with each step — fields from Step 1.3+ are added later
export interface IUser extends Document {
  _id: Types.ObjectId;
  phone: string;
  phoneVerified: boolean;
  isDeleted: boolean;
  setupStep: number;      // 0 = just registered, 6 = fully onboarded
  setupComplete: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    phone:          { type: String, required: true, unique: true, trim: true },
    phoneVerified:  { type: Boolean, default: false },
    isDeleted:      { type: Boolean, default: false },
    setupStep:      { type: Number, default: 0 },
    setupComplete:  { type: Boolean, default: false },
  },
  { timestamps: true },
);

export default model<IUser>('User', UserSchema);
