import { asyncHandler } from '../utils/asyncHandler';
import { requireUser } from '../middleware/auth';
import { financeService } from '../services/financeService';
import { created, ok, paginated } from '../utils/response';

export const financeController = {
  listPlans: asyncHandler(async (req, res) => {
    return ok(res, await financeService.listPlans(req.query as Record<string, unknown>));
  }),

  createPlan: asyncHandler(async (req, res) => {
    return created(res, await financeService.createPlan(requireUser(req), req.body, req));
  }),

  updatePlan: asyncHandler(async (req, res) => {
    return ok(res, await financeService.updatePlan(requireUser(req), req.params.id, req.body, req));
  }),

  deletePlan: asyncHandler(async (req, res) => {
    return ok(res, await financeService.deletePlan(requireUser(req), req.params.id, req));
  }),

  apply: asyncHandler(async (req, res) => {
    return created(res, await financeService.apply(requireUser(req), req.body, req));
  }),

  listLoans: asyncHandler(async (req, res) => {
    const result = await financeService.listLoans(requireUser(req), req.query as Record<string, unknown>);
    return paginated(res, result.items, result.meta);
  }),

  getLoan: asyncHandler(async (req, res) => {
    return ok(res, await financeService.getLoan(requireUser(req), req.params.id));
  }),

  review: asyncHandler(async (req, res) => {
    return ok(res, await financeService.review(requireUser(req), req.params.id, req.body, req));
  }),

  recordPayment: asyncHandler(async (req, res) => {
    return created(res, await financeService.recordPayment(requireUser(req), req.body, req));
  }),

  listPayments: asyncHandler(async (req, res) => {
    const result = await financeService.listPayments(requireUser(req), req.query as Record<string, unknown>);
    return paginated(res, result.items, result.meta);
  }),

  listSubsidies: asyncHandler(async (req, res) => {
    return ok(res, await financeService.listSubsidies(requireUser(req), req.query as Record<string, unknown>));
  }),
};
