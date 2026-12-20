import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { MediaAssetModel } from '../models/MediaAsset';
import { AppError, badRequest, notFound } from '../utils/AppError';

const UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads');
const PUBLIC_DIR = path.join(UPLOAD_ROOT, 'public');
const PRIVATE_DIR = path.join(UPLOAD_ROOT, 'private');

function ensureDirs() {
  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  fs.mkdirSync(PRIVATE_DIR, { recursive: true });
}

const IMAGE_MIME: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };
const DOC_MIME: Record<string, string> = { 'application/pdf': '.pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx' };

export const mediaService = {
  ensureDirs,
  async saveBase64(input: { fileName: string; mimeType: string; dataBase64: string; kind?: 'image'|'document'; isPublic?: boolean; alt?: string; uploadedBy?: string }) {
    ensureDirs();
    const mimeType = String(input.mimeType || '').toLowerCase();
    const kind = input.kind === 'document' ? 'document' : 'image';
    const allowed = kind === 'document' ? DOC_MIME : IMAGE_MIME;
    const ext = allowed[mimeType];
    if (!ext) throw badRequest(kind === 'document' ? 'Only PDF or DOCX files are allowed' : 'Only JPG, PNG, WEBP, or GIF images are allowed');
    const buf = Buffer.from(String(input.dataBase64 || '').replace(/^data:[^;]+;base64,/, ''), 'base64');
    if (!buf.length) throw badRequest('Empty file');
    const max = kind === 'document' ? 5 * 1024 * 1024 : 3 * 1024 * 1024;
    if (buf.length > max) throw badRequest(`File exceeds ${Math.round(max/1024/1024)}MB limit`);
    const safeBase = String(input.fileName || 'upload').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'upload';
    const fileName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safeBase.endsWith(ext) ? safeBase : safeBase + ext}`;
    const isPublic = kind === 'image' ? input.isPublic !== false : false;
    const dir = isPublic ? PUBLIC_DIR : PRIVATE_DIR;
    fs.writeFileSync(path.join(dir, fileName), buf);
    const urlPath = isPublic ? `/uploads/public/${fileName}` : `/uploads/private/${fileName}`;
    const doc = await MediaAssetModel.create({ originalName: safeBase, fileName, mimeType, size: buf.length, kind, isPublic, alt: input.alt?.trim() || undefined, urlPath, uploadedBy: input.uploadedBy });
    const json = doc.toJSON() as Record<string, unknown>;
    return { ...json, url: urlPath };
  },
  async list(kind?: string) {
    const filter: Record<string, unknown> = {};
    if (kind) filter.kind = kind;
    const items = await MediaAssetModel.find(filter).sort({ createdAt: -1 }).limit(200).lean();
    return items.map((m: any) => ({ ...m, id: String(m._id ?? m.id), url: m.urlPath }));
  },
  async remove(id: string) {
    const doc = await MediaAssetModel.findById(id).lean();
    if (!doc) throw notFound('Media not found');
    const dir = doc.isPublic ? PUBLIC_DIR : PRIVATE_DIR;
    const full = path.join(dir, doc.fileName);
    if (fs.existsSync(full)) fs.unlinkSync(full);
    await MediaAssetModel.deleteOne({ _id: id });
    return { deleted: true, id };
  },
  getPrivatePath(fileName: string) {
    ensureDirs();
    const safe = path.basename(fileName);
    const full = path.join(PRIVATE_DIR, safe);
    if (!fs.existsSync(full)) throw notFound('File not found');
    return full;
  }
};
