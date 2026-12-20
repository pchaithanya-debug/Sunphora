import { Router } from 'express';
import { installationsController } from '../controllers/installationsController';
import { telemetryController } from '../controllers/telemetryController';
import { simulationController } from '../controllers/simulationController';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  assignUsersSchema,
  createInstallationSchema,
  listInstallationsQuery,
  readingsQuery,
  simulationControlSchema,
  updateInstallationSchema,
} from '../validators/installation';

export const installationsRouter = Router();

installationsRouter.use(authenticate);

installationsRouter.get('/', validate({ query: listInstallationsQuery }), installationsController.list);
installationsRouter.post('/', authorize('SUPER_ADMIN', 'OWNER'), validate({ body: createInstallationSchema }), installationsController.create);
installationsRouter.get('/:id', installationsController.get);
installationsRouter.patch(
  '/:id',
  authorize('SUPER_ADMIN', 'OWNER'),
  validate({ body: updateInstallationSchema }),
  installationsController.update,
);
installationsRouter.post('/:id/deactivate', authorize('SUPER_ADMIN', 'OWNER'), installationsController.deactivate);
installationsRouter.post('/:id/activate', authorize('SUPER_ADMIN', 'OWNER'), installationsController.activate);
installationsRouter.delete('/:id/permanent', authorize('SUPER_ADMIN', 'OWNER'), installationsController.remove);
installationsRouter.delete('/:id', authorize('SUPER_ADMIN', 'OWNER'), installationsController.deactivate);
installationsRouter.post(
  '/:id/assign-users',
  authorize('SUPER_ADMIN', 'OWNER'),
  validate({ body: assignUsersSchema }),
  installationsController.assignUsers,
);

installationsRouter.get('/:id/sensors', telemetryController.sensors);
installationsRouter.get('/:id/readings', validate({ query: readingsQuery }), telemetryController.history);
installationsRouter.post('/:id/simulate', authorize('SUPER_ADMIN', 'OWNER'), telemetryController.simulateTick);

installationsRouter.get('/:id/simulation/history', simulationController.history);
installationsRouter.put(
  '/:id/simulation',
  authorize('SUPER_ADMIN', 'OWNER'),
  validate({ body: simulationControlSchema }),
  simulationController.setScenario,
);
installationsRouter.patch('/:id/simulation/enabled', authorize('SUPER_ADMIN', 'OWNER'), simulationController.setEnabled);
