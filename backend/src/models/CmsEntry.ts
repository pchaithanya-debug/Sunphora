import { Schema, model, type InferSchemaType } from 'mongoose';
import { applyJsonTransform } from './plugins';

const schema = new Schema({
  kind: { type: String, required: true, trim: true, index: true },
  slug: { type: String, required: true, trim: true, index: true },
  title: { type: String, trim: true, maxlength: 200 },
  status: { type: String, enum: ['DRAFT','PUBLISHED','ARCHIVED'], default: 'DRAFT', index: true },
  order: { type: Number, default: 0 },
  data: { type: Schema.Types.Mixed, default: {} },
  seo: { type: Schema.Types.Mixed, default: {} },
  publishedAt: { type: Date },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });
schema.index({ kind: 1, slug: 1 }, { unique: true });
applyJsonTransform(schema);
export type CmsEntry = InferSchemaType<typeof schema>;
export const CmsEntryModel = model<CmsEntry>('CmsEntry', schema);
