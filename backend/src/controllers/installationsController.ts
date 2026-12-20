import { asyncHandler } from '../utils/asyncHandler';
import { requireUser } from '../middleware/auth';
import { installationService } from '../services/installationService';
import { created, ok, paginated } from '../utils/response';

export const installationsController = {
  list: asyncHandler(async (req, res) => {
    const result = await installationService.list(requireUser(req), req.query as Record<string, unknown>);
    return paginated(res, result.items, result.meta);
  }),

  get: asyncHandler(async (req, res) => {
    return ok(res, await installationService.getById(requireUser(req), req.params.id));
  }),

  create: asyncHandler(async (req, res) => {
    const installation = await installationService.create(requireUser(req), req.body, req);
    return created(res, installation);
  }),

  update: asyncHandler(async (req, res) => {
    const installation = await installationService.update(requireUser(req), req.params.id, req.body, req);
    return ok(res, installation);
  }),

  deactivate: asyncHandler(async (req, res) => {
    const installation = await installationService.deactivate(requireUser(req), req.params.id, req);
    return ok(res, installation);
  }),

  activate: asyncHandler(async (req, res) => {
    const installation = await installationService.activate(requireUser(req), req.params.id, req);
    return ok(res, installation);
  }),

  remove: asyncHandler(async (req, res) => {
    return ok(res, await installationService.remove(requireUser(req), req.params.id, req));
  }),

  assignUsers: asyncHandler(async (req, res) => {
    const installation = await installationService.assignUsers(requireUser(req), req.params.id, req.body, req);
    return ok(res, installation);
  }),

};
