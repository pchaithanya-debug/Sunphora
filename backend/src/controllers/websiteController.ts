import { asyncHandler } from '../utils/asyncHandler';
import { ContactEnquiryModel } from '../models/ContactEnquiry';
import { JobApplicationModel } from '../models/JobApplication';
import { created, ok, paginated, buildPaginationMeta } from '../utils/response';
import { parsePagination } from '../utils/pagination';
import { badRequest, notFound } from '../utils/AppError';
import path from 'node:path';

function ref(prefix: string) {
  const n = Date.now().toString(36).toUpperCase();
  const r = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${n}-${r}`;
}

export const websiteController = {
  submitContact: asyncHandler(async (req, res) => {
    const b = req.body as Record<string, unknown>;
    const fullName = String(b.fullName || '').trim();
    const email = String(b.email || '').trim().toLowerCase();
    const enquiryType = String(b.enquiryType || '').trim();
    const subject = String(b.subject || '').trim();
    const message = String(b.message || '').trim();
    const phone = String(b.phone || '').trim();
    const consent = Boolean(b.consent);
    if (!fullName || !email || !enquiryType || !subject || !message || !consent) throw badRequest('Please complete all required fields and provide consent.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest('Please provide a valid email address.');
    const doc = await ContactEnquiryModel.create({ reference: ref('ENQ'), fullName, email, phone, enquiryType, subject, message, status: 'NEW' });
    return created(res, { reference: doc.reference, status: doc.status });
  }),

  listContacts: asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 20, 100);
    const q = req.query as Record<string, unknown>;
    const filter: Record<string, unknown> = {};
    if (q.status) filter.status = q.status;
    if (q.enquiryType) filter.enquiryType = q.enquiryType;
    if (q.search) {
      const term = String(q.search).trim();
      filter.$or = [{ fullName: { $regex: term, $options: 'i' } }, { email: { $regex: term, $options: 'i' } }, { subject: { $regex: term, $options: 'i' } }, { reference: { $regex: term, $options: 'i' } }];
    }
    const [items, total] = await Promise.all([
      ContactEnquiryModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      ContactEnquiryModel.countDocuments(filter),
    ]);
    return paginated(res, items, buildPaginationMeta(page, limit, total));
  }),

  updateContact: asyncHandler(async (req, res) => {
    const status = String((req.body as Record<string, unknown>)?.status || '').trim();
    const internalNotes = (req.body as Record<string, unknown>)?.internalNotes;
    const updates: Record<string, unknown> = {};
    if (status) {
      if (!['NEW','IN_REVIEW','IN_PROGRESS','RESPONDED','RESOLVED','CLOSED'].includes(status)) throw badRequest('Invalid status');
      updates.status = status;
    }
    if (internalNotes !== undefined) updates.internalNotes = String(internalNotes);
    const doc = await ContactEnquiryModel.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true }).lean();
    if (!doc) throw badRequest('Enquiry not found');
    return ok(res, doc);
  }),

  submitApplication: asyncHandler(async (req, res) => {
    const b = req.body as Record<string, unknown>;
    const fullName = String(b.fullName || '').trim();
    const email = String(b.email || '').trim().toLowerCase();
    const phone = String(b.phone || '').trim();
    const position = String(b.position || '').trim();
    const consent = Boolean(b.consent);
    if (!fullName || !email || !phone || !position || !consent) throw badRequest('Please complete all required fields and provide consent.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest('Please provide a valid email address.');
    let resumeFileName: string | undefined;
    let resumeMimeType: string | undefined;
    let resumeSize: number | undefined;
    let resumeStoredName: string | undefined;
    if (b.resumeDataBase64 && b.resumeFileName) {
      const { mediaService } = await import('../services/mediaService');
      const saved = await mediaService.saveBase64({
        fileName: String(b.resumeFileName),
        mimeType: String(b.resumeMimeType || ''),
        dataBase64: String(b.resumeDataBase64),
        kind: 'document',
        isPublic: false,
      }) as unknown as Record<string, unknown>;
      resumeFileName = String(saved.originalName || b.resumeFileName);
      resumeMimeType = String(saved.mimeType || b.resumeMimeType || '');
      resumeSize = Number(saved.size || 0);
      resumeStoredName = String(saved.fileName || '');
    }
    const doc = await JobApplicationModel.create({
      reference: ref('APP'),
      fullName, email, phone, position,
      education: String(b.education || '').trim(),
      experienceLevel: String(b.experienceLevel || '').trim(),
      coverLetter: String(b.coverLetter || '').trim(),
      resumeFileName,
      resumeMimeType,
      resumeSize,
      resumeStoredName,
      status: 'NEW',
    });
    return created(res, { reference: doc.reference, status: doc.status });
  }),

  listApplications: asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 20, 100);
    const q = req.query as Record<string, unknown>;
    const filter: Record<string, unknown> = {};
    if (q.status) filter.status = q.status;
    if (q.search) {
      const term = String(q.search).trim();
      filter.$or = [{ fullName: { $regex: term, $options: 'i' } }, { email: { $regex: term, $options: 'i' } }, { position: { $regex: term, $options: 'i' } }, { reference: { $regex: term, $options: 'i' } }];
    }
    const [items, total] = await Promise.all([
      JobApplicationModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      JobApplicationModel.countDocuments(filter),
    ]);
    return paginated(res, items, buildPaginationMeta(page, limit, total));
  }),

  updateApplication: asyncHandler(async (req, res) => {
    const status = String((req.body as Record<string, unknown>)?.status || '').trim();
    const internalNotes = (req.body as Record<string, unknown>)?.internalNotes;
    const updates: Record<string, unknown> = {};
    if (status) {
      if (!['NEW','REVIEWING','SHORTLISTED','REJECTED','CLOSED'].includes(status)) throw badRequest('Invalid status');
      updates.status = status;
    }
    if (internalNotes !== undefined) updates.internalNotes = String(internalNotes);
    const doc = await JobApplicationModel.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true }).lean();
    if (!doc) throw badRequest('Application not found');
    return ok(res, doc);
  }),

  downloadResume: asyncHandler(async (req, res) => {
    const doc = await JobApplicationModel.findById(req.params.id).lean();
    if (!doc || !doc.resumeStoredName) throw notFound('Resume not found');
    const { mediaService } = await import('../services/mediaService');
    const full = mediaService.getPrivatePath(String(doc.resumeStoredName));
    return res.download(full, String(doc.resumeFileName || path.basename(full)));
  }),
};
