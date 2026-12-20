import { Router } from 'express';
import { financeController } from '../controllers/financeController';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  applyLoanSchema,
  createPlanSchema,
  listLoansQuery,
  recordPaymentSchema,
  reviewLoanSchema,
  updatePlanSchema,
} from '../validators/finance';

export const financeRouter = Router();

financeRouter.use(authenticate);

financeRouter.get('/plans', financeController.listPlans);
financeRouter.post('/plans', authorize('SUPER_ADMIN', 'FINANCE'), validate({ body: createPlanSchema }), financeController.createPlan);
financeRouter.patch(
  '/plans/:id',
  authorize('SUPER_ADMIN', 'FINANCE'),
  validate({ body: updatePlanSchema }),
  financeController.updatePlan,
);
financeRouter.delete('/plans/:id', authorize('SUPER_ADMIN', 'FINANCE'), financeController.deletePlan);

financeRouter.get('/loans', validate({ query: listLoansQuery }), financeController.listLoans);
financeRouter.post('/loans', authorize('FARMER'), validate({ body: applyLoanSchema }), financeController.apply);
financeRouter.get('/loans/:id', financeController.getLoan);
financeRouter.post(
  '/loans/:id/review',
  authorize('SUPER_ADMIN', 'FINANCE'),
  validate({ body: reviewLoanSchema }),
  financeController.review,
);

financeRouter.get('/payments', financeController.listPayments);
financeRouter.post(
  '/payments',
  authorize('SUPER_ADMIN', 'FINANCE'),
  validate({ body: recordPaymentSchema }),
  financeController.recordPayment,
);
financeRouter.get('/subsidies', financeController.listSubsidies);
