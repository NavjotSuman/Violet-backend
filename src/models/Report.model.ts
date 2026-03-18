// Step 3.4 — Report model
import { Schema, model, Document } from 'mongoose';
export interface IReport extends Document {}
const ReportSchema = new Schema({}, { timestamps: true });
export default model<IReport>('Report', ReportSchema);
