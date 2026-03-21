import { Schema, model, Document, Types } from 'mongoose';

export interface IFavorite extends Document {
  user:      Types.ObjectId;
  savedUser: Types.ObjectId;
  createdAt: Date;
}

const FavoriteSchema = new Schema<IFavorite>(
  {
    user:      { type: Schema.Types.ObjectId, ref: 'User', required: true },
    savedUser: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

FavoriteSchema.index({ user: 1, savedUser: 1 }, { unique: true });
FavoriteSchema.index({ user: 1 });

export default model<IFavorite>('Favorite', FavoriteSchema);
