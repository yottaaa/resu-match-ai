import { Router } from 'express';
import { authenticate } from '../../shared/middleware/authenticate';
import { authorizeRole } from '../../shared/middleware/authorizeRole';
import { jobsController } from './jobs.controller';

const recruiterAuth = [authenticate, authorizeRole('recruiter')] as const;

export const jobsRouter = Router();

jobsRouter.get('/', jobsController.listActive);
jobsRouter.get('/recruiter', ...recruiterAuth, jobsController.listForRecruiter);
jobsRouter.post('/recruiter', ...recruiterAuth, jobsController.createJob);
jobsRouter.get('/recruiter/:id', ...recruiterAuth, jobsController.getRecruiterJobDetail);
jobsRouter.put('/recruiter/:id', ...recruiterAuth, jobsController.updateJob);
jobsRouter.delete('/recruiter/:id', ...recruiterAuth, jobsController.deleteJob);
jobsRouter.get('/:id', jobsController.getById);
