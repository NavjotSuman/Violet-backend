// Step 3.2 — Like model
import { Schema, model, Document } from 'mongoose';
export interface ILike extends Document {}
const LikeSchema = new Schema({}, { timestamps: true });
export default model<ILike>('Like', LikeSchema);
