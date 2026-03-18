// Step 4.1 — Message model
import { Schema, model, Document } from 'mongoose';
export interface IMessage extends Document {}
const MessageSchema = new Schema({}, { timestamps: true });
export default model<IMessage>('Message', MessageSchema);
