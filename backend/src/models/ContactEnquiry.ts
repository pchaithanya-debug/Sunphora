import { Schema, model, type InferSchemaType } from 'mongoose';
import { applyJsonTransform } from './plugins';

const schema = new Schema({
  reference: { type: String, required: true, unique: true, index: true },
  fullName: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 160 },
  phone: { type: String, trim: true, maxlength: 40 },
  enquiryType: { type: String, required: true, trim: true, maxlength: 80 },
  subject: { type: String, required: true, trim: true, maxlength: 160 },
  message: { type: String, required: true, trim: true, maxlength: 4000 },
  status: { type: String, enum: ['NEW','IN_REVIEW','IN_PROGRESS','RESPONDED','RESOLVED','CLOSED'], default: 'NEW', index: true },
  internalNotes: { type: String, trim: true, maxlength: 4000 },
}, { timestamps: true });
applyJsonTransform(schema);
export type ContactEnquiry = InferSchemaType<typeof schema>;
export const ContactEnquiryModel = model<ContactEnquiry>('ContactEnquiry', schema);
