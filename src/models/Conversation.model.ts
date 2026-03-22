import { Schema, model, Document, Types } from 'mongoose';

export interface IConversation extends Document {
  participants:    Types.ObjectId[];
  deletedFor:      Types.ObjectId[];
  requestFor:      Types.ObjectId[];   // users for whom this conv is a pending request
  lastMessage?:    Types.ObjectId;
  createdAt:       Date;
  updatedAt:       Date;
}

const ConversationSchema = new Schema<IConversation>(
  {
    participants: [{ type: Schema.Types.ObjectId, ref: 'User', required: true }],
    deletedFor:   [{ type: Schema.Types.ObjectId, ref: 'User' }],
    requestFor:   [{ type: Schema.Types.ObjectId, ref: 'User', default: [] }],
    lastMessage:  { type: Schema.Types.ObjectId, ref: 'Message' },
  },
  { timestamps: true },
);

ConversationSchema.index({ participants: 1 });

export default model<IConversation>('Conversation', ConversationSchema);
