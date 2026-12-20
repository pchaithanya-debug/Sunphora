import { asyncHandler } from '../utils/asyncHandler';
import { requireUser } from '../middleware/auth';
import { ok, created } from '../utils/response';
import { mediaService } from '../services/mediaService';

export const mediaController = {
  list: asyncHandler(async (req, res) => {
    return ok(res, await mediaService.list(req.query.kind ? String(req.query.kind) : undefined));
  }),
  upload: asyncHandler(async (req, res) => {
    const actor = requireUser(req);
    const body = req.body as Record<string, unknown>;
    const doc = await mediaService.saveBase64({
      fileName: String(body.fileName || 'upload'),
      mimeType: String(body.mimeType || ''),
      dataBase64: String(body.dataBase64 || ''),
      kind: body.kind === 'document' ? 'document' : 'image',
      isPublic: body.isPublic !== false,
      alt: body.alt ? String(body.alt) : undefined,
      uploadedBy: actor.id,
    });
    return created(res, doc);
  }),
  remove: asyncHandler(async (req, res) => {
    return ok(res, await mediaService.remove(String(req.params.id)));
  }),
};
