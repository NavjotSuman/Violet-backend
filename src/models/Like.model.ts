import { Schema, model, Document, Types } from 'mongoose';

export interface ILike extends Document {
  fromUser: Types.ObjectId;
  toUser:   Types.ObjectId;
  createdAt: Date;
}

const LikeSchema = new Schema<ILike>(
  {
    fromUser: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    toUser:   { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

LikeSchema.index({ fromUser: 1, toUser: 1 }, { unique: true });
LikeSchema.index({ toUser: 1 });

export default model<ILike>('Like', LikeSchema);
