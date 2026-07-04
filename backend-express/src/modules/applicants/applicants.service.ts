import fs from 'fs';
import path from 'path';
import { Types } from 'mongoose';
import { Applicant, ApplicantDocument, ApplicantStatus } from './applicants.model';
import {
  extractEvaluationUpdate,
  normalizeN8nEvaluations,
  N8nEvaluationPayload,
} from './n8n-evaluation';
import { Job } from '../jobs/jobs.model';
import { config } from '../../shared/config/env';
import { AppError } from '../../shared/middleware/errorHandler';
import { JobMetrics } from '../jobs/jobs.service';

export interface ApplyInput {
  firstName: string;
  lastName: string;
  email: string;
  jobId: string;
  userId?: string;
  resumePath: string;
  resumeFilename: string;
}

export interface N8nCallbackInput {
  applicantId: string;
  status: ApplicantStatus;
  aiScore: number;
  aiReason?: string;
}

export interface CandidateApplicationView {
  _id: Types.ObjectId;
  status: ApplicantStatus;
  aiScore?: number;
  aiReason?: string;
  resumeUrl: string;
  createdAt: Date;
  updatedAt: Date;
  job: {
    _id: Types.ObjectId;
    title: string;
    department: string;
    status: string;
  };
}

async function resolveApplicantFromEvaluation(
  payload: N8nEvaluationPayload,
): Promise<ApplicantDocument | null> {
  if (payload.applicantId) {
    return Applicant.findById(payload.applicantId).exec();
  }

  if (payload.applicantEmail && payload.jobId) {
    return Applicant.findOne({
      email: payload.applicantEmail.toLowerCase(),
      jobId: payload.jobId,
    })
      .sort({ createdAt: -1 })
      .exec();
  }

  return null;
}

export const applicantsService = {
  async createApplicant(input: ApplyInput): Promise<ApplicantDocument> {
    const job = await Job.findById(input.jobId);
    if (!job || job.status !== 'active') {
      throw new AppError(404, 'Job not found or inactive');
    }

    const resumeUrl = `/uploads/${path.basename(input.resumePath)}`;

    const applicant = await Applicant.create({
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      resumeUrl,
      jobId: input.jobId,
      userId: input.userId,
      status: 'applied',
    });

    return applicant;
  },

  async applyN8nEvaluations(body: unknown): Promise<ApplicantDocument[]> {
    const evaluations = normalizeN8nEvaluations(body);
    if (evaluations.length === 0) {
      throw new AppError(400, 'No valid n8n evaluation payload found');
    }

    const updated: ApplicantDocument[] = [];

    for (const evaluation of evaluations) {
      const applicant = await this.applyN8nEvaluation(evaluation);
      if (applicant) {
        updated.push(applicant);
      }
    }

    if (updated.length === 0) {
      throw new AppError(404, 'No matching applicant found for n8n evaluation');
    }

    return updated;
  },

  async applyN8nEvaluation(payload: N8nEvaluationPayload): Promise<ApplicantDocument | null> {
    const applicant = await resolveApplicantFromEvaluation(payload);
    if (!applicant) {
      return null;
    }

    const { status, aiScore, aiReason } = extractEvaluationUpdate(payload);
    const update: Partial<Pick<ApplicantDocument, 'status' | 'aiScore' | 'aiReason'>> = {};

    if (status) update.status = status;
    if (aiScore !== undefined) update.aiScore = aiScore;
    if (aiReason) update.aiReason = aiReason;

    if (Object.keys(update).length === 0) {
      return applicant;
    }

    return Applicant.findByIdAndUpdate(applicant._id, update, { new: true }).exec();
  },

  async processN8nForward(
    applicant: ApplicantDocument,
    resumePath: string,
    resumeFilename: string,
  ): Promise<void> {
    const resumeBuffer = fs.readFileSync(resumePath);
    const form = new FormData();

    form.append('applicantId', applicant._id.toString());
    form.append('firstName', applicant.firstName);
    form.append('lastName', applicant.lastName);
    form.append('email', applicant.email);
    form.append('jobId', applicant.jobId.toString());
    form.append('resumeUrl', `${config.publicBaseUrl}${applicant.resumeUrl}`);
    form.append('callbackUrl', `${config.publicBaseUrl}/api/applicants/n8n-callback`);
    form.append(
      'resume',
      new Blob([resumeBuffer], { type: 'application/pdf' }),
      resumeFilename,
    );

    const response = await fetch(config.n8nWebhookUrl, {
      method: 'POST',
      body: form,
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`n8n webhook failed: ${response.status} ${body}`);
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      const body = (await response.json()) as unknown;
      const evaluations = normalizeN8nEvaluations(body);

      if (evaluations.length > 0) {
        await this.applyN8nEvaluation({
          ...evaluations[0],
          applicantId: evaluations[0].applicantId ?? applicant._id.toString(),
          applicantEmail: evaluations[0].applicantEmail ?? applicant.email,
          jobId: evaluations[0].jobId ?? applicant.jobId.toString(),
        });
        return;
      }
    }

    await Applicant.findByIdAndUpdate(applicant._id, { status: 'reviewing' });
  },

  enqueueForwardToN8n(
    applicant: ApplicantDocument,
    resumePath: string,
    resumeFilename: string,
  ): void {
    void Applicant.findByIdAndUpdate(applicant._id, { status: 'reviewing' });

    void this.processN8nForward(applicant, resumePath, resumeFilename).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : 'Unknown error';
      console.error(`[n8n] Async forward failed for applicant ${applicant._id}: ${message}`);
    });
  },

  async handleN8nCallback(input: N8nCallbackInput): Promise<ApplicantDocument> {
    const applicant = await Applicant.findByIdAndUpdate(
      input.applicantId,
      {
        status: input.status,
        aiScore: input.aiScore,
        ...(input.aiReason ? { aiReason: input.aiReason } : {}),
      },
      { new: true },
    );

    if (!applicant) {
      throw new AppError(404, 'Applicant not found');
    }

    return applicant;
  },

  async findByJobSortedByScore(jobId: string): Promise<ApplicantDocument[]> {
    const applicants = await Applicant.find({ jobId }).exec();
    return applicants.sort((a, b) => {
      const scoreA = a.aiScore ?? -1;
      const scoreB = b.aiScore ?? -1;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return b.createdAt.getTime() - a.createdAt.getTime();
    });
  },

  async findByCandidate(userId: string, email: string): Promise<CandidateApplicationView[]> {
    const applicants = await Applicant.find({
      $or: [{ userId }, { email: email.toLowerCase() }],
    })
      .sort({ createdAt: -1 })
      .populate('jobId', 'title department status')
      .exec();

    return applicants
      .filter((applicant) => applicant.populated('jobId'))
      .map((applicant) => {
        const job = applicant.jobId as unknown as {
          _id: Types.ObjectId;
          title: string;
          department: string;
          status: string;
        };

        return {
          _id: applicant._id,
          status: applicant.status,
          aiScore: applicant.aiScore,
          aiReason: applicant.aiReason,
          resumeUrl: applicant.resumeUrl,
          createdAt: applicant.createdAt,
          updatedAt: applicant.updatedAt,
          job: {
            _id: job._id,
            title: job.title,
            department: job.department,
            status: job.status,
          },
        };
      });
  },

  async getMetricsForJob(jobId: string): Promise<JobMetrics> {
    const applicants = await Applicant.find({ jobId }).exec();

    return {
      totalApplicants: applicants.length,
      applied: applicants.filter((a) => a.status === 'applied').length,
      reviewing: applicants.filter((a) => a.status === 'reviewing').length,
      matched: applicants.filter((a) => a.status === 'matched').length,
      rejected: applicants.filter((a) => a.status === 'rejected').length,
    };
  },

  async getDashboardMetrics(): Promise<{
    totalJobs: number;
    activeJobs: number;
    totalApplicants: number;
    matchedApplicants: number;
  }> {
    const [totalJobs, activeJobs, totalApplicants, matchedApplicants] = await Promise.all([
      Job.countDocuments(),
      Job.countDocuments({ status: 'active' }),
      Applicant.countDocuments(),
      Applicant.countDocuments({ status: 'matched' }),
    ]);

    return { totalJobs, activeJobs, totalApplicants, matchedApplicants };
  },
};
