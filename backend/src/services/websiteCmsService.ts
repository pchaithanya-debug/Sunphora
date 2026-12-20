import { CmsEntryModel } from '../models/CmsEntry';
import { AppError, notFound } from '../utils/AppError';

const KINDS = new Set(['page','service','blog','faq','testimonial','partner','job','legal','nav','footer']);

export const websiteCmsService = {
  async list(kind: string, opts: { publishedOnly?: boolean; limit?: number; search?: string } = {}) {
    if (!KINDS.has(kind)) throw new AppError(400, 'INVALID_KIND', 'Unknown content kind');
    const filter: Record<string, unknown> = { kind };
    if (opts.publishedOnly) filter.status = 'PUBLISHED';
    if (opts.search) {
      const term = opts.search.trim();
      filter.$or = [{ title: { $regex: term, $options: 'i' } }, { slug: { $regex: term, $options: 'i' } }];
    }
    return CmsEntryModel.find(filter).sort({ order: 1, updatedAt: -1 }).limit(opts.limit ?? 200).lean();
  },
  async getBySlug(kind: string, slug: string, publishedOnly = false) {
    const filter: Record<string, unknown> = { kind, slug };
    if (publishedOnly) filter.status = 'PUBLISHED';
    const doc = await CmsEntryModel.findOne(filter).lean();
    if (!doc) throw notFound('Content not found');
    return doc;
  },
  async upsert(actorId: string, payload: any) {
    const kind = String(payload.kind || '').trim();
    if (!KINDS.has(kind)) throw new AppError(400, 'INVALID_KIND', 'Unknown content kind');
    const status = payload.status === 'PUBLISHED' ? 'PUBLISHED' : payload.status === 'ARCHIVED' ? 'ARCHIVED' : 'DRAFT';
    const base = {
      title: payload.title ?? payload.slug ?? 'Untitled',
      status,
      order: Number(payload.order ?? 0),
      data: payload.data ?? {},
      seo: payload.seo ?? {},
      updatedBy: actorId,
      publishedAt: status === 'PUBLISHED' ? new Date() : undefined,
    };
    if (payload.id) {
      const doc = await CmsEntryModel.findOneAndUpdate({ _id: payload.id, kind }, { $set: base }, { new: true }).lean();
      if (!doc) throw notFound('Content not found');
      return doc;
    }
    const slug = String(payload.slug || '').trim();
    if (!slug) throw new AppError(400, 'INVALID_SLUG', 'Slug is required');
    const doc = await CmsEntryModel.findOneAndUpdate(
      { kind, slug },
      { $set: { ...base, title: payload.title ?? slug } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).lean();
    return doc;
  },
  async remove(id: string) {
    const doc = await CmsEntryModel.findByIdAndDelete(id).lean();
    if (!doc) throw notFound('Content not found');
    return { deleted: true, id };
  },
};
