import { Schema, model, Document, Types } from 'mongoose';

export const REPORT_CATEGORIES = [
  'harassment', 'fake', 'inappropriate', 'spam', 'safety', 'bug', 'other',
] as const;
export type ReportCategory = typeof REPORT_CATEGORIES[number];

export interface IReport extends Document {
  reporter:     Types.ObjectId;
  targetUser?:  Types.ObjectId;
  category:     ReportCategory;
  description?: string;
  createdAt:    Date;
}

const ReportSchema = new Schema<IReport>(
  {
    reporter:    { type: Schema.Types.ObjectId, ref: 'User', required: true },
    targetUser:  { type: Schema.Types.ObjectId, ref: 'User' },
    category:    { type: String, enum: REPORT_CATEGORIES, required: true },
    description: { type: String, trim: true, maxlength: 1000 },
  },
  { timestamps: true },
);

export default model<IReport>('Report', ReportSchema);
