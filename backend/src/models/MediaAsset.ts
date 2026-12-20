import { Schema, model, type InferSchemaType } from 'mongoose';
import { applyJsonTransform } from './plugins';

const schema = new Schema({
  originalName: { type: String, required: true, trim: true, maxlength: 260 },
  fileName: { type: String, required: true, trim: true, maxlength: 260 },
  mimeType: { type: String, required: true, trim: true, maxlength: 120 },
  size: { type: Number, required: true },
  kind: { type: String, enum: ['image','document'], default: 'image', index: true },
  isPublic: { type: Boolean, default: true },
  alt: { type: String, trim: true, maxlength: 300 },
  urlPath: { type: String, required: true, trim: true },
  uploadedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });
applyJsonTransform(schema);
export type MediaAsset = InferSchemaType<typeof schema>;
export const MediaAssetModel = model<MediaAsset>('MediaAsset', schema);
