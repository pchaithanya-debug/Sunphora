import { asyncHandler } from '../utils/asyncHandler';
import { userService } from '../services/userService';
import { requireUser } from '../middleware/auth';
import { badRequest } from '../utils/AppError';
import { USER_ROLES, type UserRole } from '../constants';
import { created, ok, paginated } from '../utils/response';

const OPTION_ROLES: Record<'SUPER_ADMIN' | 'OWNER' | 'FINANCE', UserRole[]> = {
  SUPER_ADMIN: [...USER_ROLES],
  OWNER: ['OWNER', 'FARMER', 'TECHNICIAN'],
  FINANCE: ['OWNER', 'FARMER'],
};

export const usersController = {
  list: asyncHandler(async (req, res) => {
    const actor = requireUser(req);
    const result = await userService.list(req.query as Record<string, unknown>, actor);
    return paginated(res, result.items, result.meta);
  }),

  options: asyncHandler(async (req, res) => {
    const actor = requireUser(req);
    const requested = req.query.roles
      ? [...new Set(String(req.query.roles).split(',').map((role) => role.trim() as UserRole))]
      : (['TECHNICIAN', 'FARMER', 'OWNER'] as UserRole[]);
    if (requested.some((role) => !USER_ROLES.includes(role))) throw badRequest('Invalid role requested');
    const allowed = OPTION_ROLES[actor.role as keyof typeof OPTION_ROLES] ?? [];
    const roles = requested.filter((role) => allowed.includes(role));
    if (!roles.length) throw badRequest('Requested roles are not available for your account');
    const items = await userService.options(roles, req.query.search ? String(req.query.search) : undefined, actor);
    return ok(res, items);
  }),

  get: asyncHandler(async (req, res) => {
    return ok(res, await userService.getById(req.params.id, requireUser(req)));
  }),

  create: asyncHandler(async (req, res) => {
    const user = await userService.create(req.body, req);
    return created(res, user);
  }),

  update: asyncHandler(async (req, res) => {
    const user = await userService.update(req.params.id, req.body, req);
    return ok(res, user);
  }),

  resetPassword: asyncHandler(async (req, res) => {
    await userService.resetPassword(req.params.id, req.body.password, req);
    return ok(res, { reset: true });
  }),
};
