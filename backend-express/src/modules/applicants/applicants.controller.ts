import path from 'path';
import multer from 'multer';
import { Request, Response } from 'express';
import { config } from '../../shared/config/env';
import { asyncHandler } from '../../shared/middleware/asyncHandler';
import { AppError } from '../../shared/middleware/errorHandler';
import { authService } from '../auth/auth.service';
import { applicantsService } from './applicants.service';
import { ApplicantStatus } from './applicants.model';
import { mapDecisionToStatus, normalizeN8nEvaluations } from './n8n-evaluation';

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, config.uploadDir);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${uniqueSuffix}-${file.originalname}`);
  },
});

const pdfFilter: multer.Options['fileFilter'] = (_req, file, cb) => {
  if (file.mimetype === 'application/pdf') {
    cb(null, true);
    return;
  }
  cb(new Error('Only PDF files are allowed'));
};

export const uploadResume = multer({
  storage,
  fileFilter: pdfFilter,
  limits: { fileSize: 10 * 1024 * 1024 },
}).single('resume');

export const applicantsController = {
  apply: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const { firstName, lastName, email, jobId } = req.body as Record<string, string>;

    if (!firstName || !lastName || !email || !jobId) {
      throw new AppError(400, 'firstName, lastName, email, and jobId are required');
    }

    if (!req.file) {
      throw new AppError(400, 'Resume PDF is required');
    }

    const applicant = await applicantsService.createApplicant({
      firstName,
      lastName,
      email,
      jobId,
      userId: req.user?.userId,
      resumePath: req.file.path,
      resumeFilename: req.file.originalname,
    });

    applicantsService.enqueueForwardToN8n(
      applicant,
      req.file.path,
      req.file.originalname,
    );

    res.status(202).json({
      message: 'Application received. AI evaluation is running in the background.',
      applicant: {
        id: applicant._id,
        firstName: applicant.firstName,
        lastName: applicant.lastName,
        email: applicant.email,
        status: 'reviewing',
      },
    });
  }),

  n8nCallback: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const body = req.body as unknown;
    const evaluations = normalizeN8nEvaluations(body);

    if (evaluations.length > 0) {
      const applicants = await applicantsService.applyN8nEvaluations(body);
      res.json({
        message: 'Applicant(s) updated from n8n evaluation',
        applicants,
      });
      return;
    }

    const legacy = body as {
      applicantId?: string;
      status?: ApplicantStatus;
      aiScore?: number;
      aiReason?: string;
      decision?: string;
      reason?: string;
    };

    const status = legacy.status ?? mapDecisionToStatus(legacy.decision);
    const aiScore = legacy.aiScore;
    const aiReason = legacy.aiReason ?? legacy.reason;

    if (!legacy.applicantId || !status || aiScore === undefined) {
      throw new AppError(
        400,
        'Expected n8n payload with applicantEmail/jobId/decision/aiScore or applicantId/status/aiScore',
      );
    }

    const validStatuses: ApplicantStatus[] = ['applied', 'reviewing', 'matched', 'rejected'];
    if (!validStatuses.includes(status)) {
      throw new AppError(400, 'Invalid status value');
    }

    if (typeof aiScore !== 'number' || aiScore < 0 || aiScore > 100) {
      throw new AppError(400, 'aiScore must be a number between 0 and 100');
    }

    const applicant = await applicantsService.handleN8nCallback({
      applicantId: legacy.applicantId,
      status,
      aiScore,
      aiReason,
    });

    res.json({
      message: 'Applicant updated',
      applicant,
    });
  }),

  myApplications: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new AppError(401, 'Authentication required');
    }

    const user = await authService.getUserById(req.user.userId);
    const applications = await applicantsService.findByCandidate(req.user.userId, user.email);

    res.json(applications);
  }),

  dashboardMetrics: asyncHandler(async (_req: Request, res: Response): Promise<void> => {
    const metrics = await applicantsService.getDashboardMetrics();
    res.json(metrics);
  }),
};
