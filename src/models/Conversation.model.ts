// Step 4.1 — Conversation model
import { Schema, model, Document } from 'mongoose';
export interface IConversation extends Document {}
const ConversationSchema = new Schema({}, { timestamps: true });
export default model<IConversation>('Conversation', ConversationSchema);
