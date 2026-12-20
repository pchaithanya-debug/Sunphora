import { Router } from 'express';
import { authRouter } from './auth.routes';
import { usersRouter } from './users.routes';
import { installationsRouter } from './installations.routes';
import { alertsRouter } from './alerts.routes';
import { maintenanceRouter } from './maintenance.routes';
import { financeRouter } from './finance.routes';
import { analyticsRouter } from './analytics.routes';
import { reportsRouter } from './reports.routes';
import { adminRouter } from './admin.routes';
import { simulationRouter } from './simulation.routes';
import { notificationsRouter } from './notifications.routes';
import { telemetryRouter } from './telemetry.routes';
import { websiteRouter } from './website.routes';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok', service: 'sunphora-api', timestamp: new Date().toISOString() } });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/users', usersRouter);
apiRouter.use('/installations', installationsRouter);
apiRouter.use('/alerts', alertsRouter);
apiRouter.use('/maintenance', maintenanceRouter);
apiRouter.use('/financing', financeRouter);
apiRouter.use('/analytics', analyticsRouter);
apiRouter.use('/reports', reportsRouter);
apiRouter.use('/admin', adminRouter);
apiRouter.use('/simulation', simulationRouter);
apiRouter.use('/notifications', notificationsRouter);
apiRouter.use('/telemetry', telemetryRouter);
apiRouter.use('/website', websiteRouter);
