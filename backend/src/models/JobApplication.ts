import { Schema, model, type InferSchemaType } from 'mongoose';
import { applyJsonTransform } from './plugins';

const schema = new Schema({
  reference: { type: String, required: true, unique: true, index: true },
  fullName: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 160 },
  phone: { type: String, required: true, trim: true, maxlength: 40 },
  position: { type: String, required: true, trim: true, maxlength: 160 },
  education: { type: String, trim: true, maxlength: 300 },
  experienceLevel: { type: String, trim: true, maxlength: 120 },
  coverLetter: { type: String, trim: true, maxlength: 5000 },
  resumeFileName: { type: String, trim: true, maxlength: 260 },
  resumeMimeType: { type: String, trim: true, maxlength: 120 },
  resumeSize: { type: Number },
  resumeStoredName: { type: String, trim: true, maxlength: 300 },
  status: { type: String, enum: ['NEW','REVIEWING','SHORTLISTED','REJECTED','CLOSED'], default: 'NEW', index: true },
  internalNotes: { type: String, trim: true, maxlength: 4000 },
}, { timestamps: true });
applyJsonTransform(schema);
export type JobApplication = InferSchemaType<typeof schema>;
export const JobApplicationModel = model<JobApplication>('JobApplication', schema);
