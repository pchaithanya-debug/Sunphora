import { asyncHandler } from '../utils/asyncHandler';
import { requireUser } from '../middleware/auth';
import { ok } from '../utils/response';
import { websiteCmsService } from '../services/websiteCmsService';

export const websiteCmsController = {
  listPublic: asyncHandler(async (req, res) => {
    const kind = String(req.params.kind);
    const search = req.query.search ? String(req.query.search) : undefined;
    return ok(res, await websiteCmsService.list(kind, { publishedOnly: true, search }));
  }),
  getPublic: asyncHandler(async (req, res) => {
    return ok(res, await websiteCmsService.getBySlug(String(req.params.kind), String(req.params.slug), true));
  }),
  listAdmin: asyncHandler(async (req, res) => {
    const kind = String(req.params.kind);
    const search = req.query.search ? String(req.query.search) : undefined;
    return ok(res, await websiteCmsService.list(kind, { publishedOnly: false, search }));
  }),
  upsert: asyncHandler(async (req, res) => {
    const actor = requireUser(req);
    return ok(res, await websiteCmsService.upsert(actor.id, { ...(req.body as Record<string, unknown>), kind: req.params.kind, id: req.params.id || (req.body as Record<string, unknown>).id }));
  }),
  remove: asyncHandler(async (req, res) => {
    return ok(res, await websiteCmsService.remove(req.params.id));
  }),
};
