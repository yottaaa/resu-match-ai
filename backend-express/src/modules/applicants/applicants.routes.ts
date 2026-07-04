import { Router } from 'express';
import { authenticate } from '../../shared/middleware/authenticate';
import { authorizeRole } from '../../shared/middleware/authorizeRole';
import { n8nCallbackAuth } from '../../shared/middleware/n8nCallbackAuth';
import {
  applicantsController,
  uploadResume,
} from './applicants.controller';

export const applicantsRouter = Router();

applicantsRouter.get(
  '/my-applications',
  authenticate,
  authorizeRole('candidate'),
  applicantsController.myApplications,
);
applicantsRouter.get(
  '/dashboard/metrics',
  authenticate,
  authorizeRole('recruiter'),
  applicantsController.dashboardMetrics,
);
applicantsRouter.post(
  '/apply',
  authenticate,
  authorizeRole('candidate'),
  uploadResume,
  applicantsController.apply,
);
applicantsRouter.post(
  '/n8n-callback',
  n8nCallbackAuth,
  applicantsController.n8nCallback,
);
