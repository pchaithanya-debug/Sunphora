import { Router } from 'express';
import { usersController } from '../controllers/usersController';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  createUserSchema,
  listUsersQuery,
  resetPasswordSchema,
  updateUserSchema,
  userOptionsQuery,
  userIdParams,
} from '../validators/users';

export const usersRouter = Router();

usersRouter.use(authenticate);

usersRouter.get(
  '/options',
  authorize('SUPER_ADMIN', 'OWNER', 'FINANCE'),
  validate({ query: userOptionsQuery }),
  usersController.options,
);
usersRouter.get('/', authorize('SUPER_ADMIN', 'FINANCE', 'OWNER'), validate({ query: listUsersQuery }), usersController.list);
usersRouter.post('/', authorize('SUPER_ADMIN'), validate({ body: createUserSchema }), usersController.create);
usersRouter.get('/:id', authorize('SUPER_ADMIN', 'FINANCE', 'OWNER'), validate({ params: userIdParams }), usersController.get);
usersRouter.patch('/:id', authorize('SUPER_ADMIN'), validate({ params: userIdParams, body: updateUserSchema }), usersController.update);
usersRouter.post(
  '/:id/reset-password',
  authorize('SUPER_ADMIN'),
  validate({ params: userIdParams, body: resetPasswordSchema }),
  usersController.resetPassword,
);
