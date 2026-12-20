import { Router } from 'express';
import { websiteController } from '../controllers/websiteController';
import { websiteCmsController } from '../controllers/websiteCmsController';
import { authenticate, authorize } from '../middleware/auth';
import { mediaController } from '../controllers/mediaController';

export const websiteRouter = Router();

websiteRouter.post('/contact', websiteController.submitContact);
websiteRouter.post('/careers/apply', websiteController.submitApplication);

websiteRouter.get('/public/:kind', websiteCmsController.listPublic);
websiteRouter.get('/public/:kind/:slug', websiteCmsController.getPublic);

websiteRouter.get('/admin/contact-enquiries', authenticate, authorize('SUPER_ADMIN'), websiteController.listContacts);
websiteRouter.patch('/admin/contact-enquiries/:id', authenticate, authorize('SUPER_ADMIN'), websiteController.updateContact);
websiteRouter.get('/admin/job-applications', authenticate, authorize('SUPER_ADMIN'), websiteController.listApplications);
websiteRouter.patch('/admin/job-applications/:id', authenticate, authorize('SUPER_ADMIN'), websiteController.updateApplication);
websiteRouter.get('/admin/job-applications/:id/resume', authenticate, authorize('SUPER_ADMIN'), websiteController.downloadResume);

websiteRouter.get('/admin/cms/:kind', authenticate, authorize('SUPER_ADMIN'), websiteCmsController.listAdmin);
websiteRouter.post('/admin/cms/:kind', authenticate, authorize('SUPER_ADMIN'), websiteCmsController.upsert);
websiteRouter.patch('/admin/cms/:kind/:id', authenticate, authorize('SUPER_ADMIN'), websiteCmsController.upsert);
websiteRouter.delete('/admin/cms/:kind/:id', authenticate, authorize('SUPER_ADMIN'), websiteCmsController.remove);

websiteRouter.get('/admin/media', authenticate, authorize('SUPER_ADMIN'), mediaController.list);
websiteRouter.post('/admin/media', authenticate, authorize('SUPER_ADMIN'), mediaController.upload);
websiteRouter.delete('/admin/media/:id', authenticate, authorize('SUPER_ADMIN'), mediaController.remove);
