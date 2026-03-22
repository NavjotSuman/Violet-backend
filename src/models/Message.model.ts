import { Schema, model, Document, Types } from 'mongoose';

export interface IMessage extends Document {
  _id:                Types.ObjectId;
  conversation:       Types.ObjectId;
  sender:             Types.ObjectId;
  text?:              string;
  mediaUrl?:          string;   // Cloudinary secure URL — Step 4.3
  mediaCloudinaryId?: string;   // Cloudinary public_id — used for deletion on expiry
  mediaType?:         'image';  // Step 4.3
  readBy:             Types.ObjectId[];
  deleteAt?:          Date;     // Set to now+24h when recipient reads — TTL deletes at this time
  createdAt:          Date;
  updatedAt:          Date;
}

const MessageSchema = new Schema<IMessage>(
  {
    conversation:       { type: Schema.Types.ObjectId, ref: 'Conversation', required: true },
    sender:             { type: Schema.Types.ObjectId, ref: 'User',         required: true },
    text:               { type: String, trim: true },
    mediaUrl:           { type: String },
    mediaCloudinaryId:  { type: String },
    mediaType:          { type: String, enum: ['image'] },
    readBy:             [{ type: Schema.Types.ObjectId, ref: 'User' }],
    // deleteAt is ONLY set when the recipient reads the message.
    // Unread messages have no deleteAt and persist indefinitely.
    deleteAt:           { type: Date },
  },
  { timestamps: true },
);

// TTL index — MongoDB deletes the document automatically when deleteAt is reached.
// expireAfterSeconds: 0 means "delete at exactly deleteAt, not N seconds after it".
MessageSchema.index({ deleteAt: 1 }, { expireAfterSeconds: 0, sparse: true });

// Query performance indexes
MessageSchema.index({ conversation: 1, createdAt: 1 });
MessageSchema.index({ conversation: 1, sender: 1 });

export default model<IMessage>('Message', MessageSchema);
