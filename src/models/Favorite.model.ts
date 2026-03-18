// Step 3.3 — Favorite model
import { Schema, model, Document } from 'mongoose';
export interface IFavorite extends Document {}
const FavoriteSchema = new Schema({}, { timestamps: true });
export default model<IFavorite>('Favorite', FavoriteSchema);
