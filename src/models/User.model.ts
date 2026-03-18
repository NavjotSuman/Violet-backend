// Step 1.2 — Basic User model (expanded in Step 1.3)
import { Schema, model, Document } from 'mongoose';
export interface IUser extends Document {}
const UserSchema = new Schema({}, { timestamps: true });
export default model<IUser>('User', UserSchema);
