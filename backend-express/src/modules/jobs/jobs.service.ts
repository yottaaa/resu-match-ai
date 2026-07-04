import { IJob, Job, JobDocument, JobStatus } from './jobs.model';
import { AppError } from '../../shared/middleware/errorHandler';

export interface JobMetrics {
  totalApplicants: number;
  matched: number;
  reviewing: number;
  rejected: number;
  applied: number;
}

export interface JobWithMetrics extends JobDocument {
  metrics: JobMetrics;
}

export type CreateJobInput = IJob;
export type UpdateJobInput = Partial<IJob>;

function parseStatus(value: unknown): JobStatus {
  if (value === 'active' || value === 'inactive') {
    return value;
  }
  throw new AppError(400, 'status must be active or inactive');
}

export const jobsService = {
  async findActiveJobs(): Promise<JobDocument[]> {
    return Job.find({ status: 'active' }).sort({ createdAt: -1 }).exec();
  },

  async findAllJobs(): Promise<JobDocument[]> {
    return Job.find().sort({ createdAt: -1 }).exec();
  },

  async findById(id: string): Promise<JobDocument | null> {
    return Job.findById(id).exec();
  },

  async findActiveById(id: string): Promise<JobDocument | null> {
    return Job.findOne({ _id: id, status: 'active' }).exec();
  },

  async createJob(input: CreateJobInput): Promise<JobDocument> {
    return Job.create({
      title: input.title,
      department: input.department,
      description: input.description,
      requirements: input.requirements,
      status: input.status ?? 'active',
    });
  },

  async updateJob(id: string, input: UpdateJobInput): Promise<JobDocument> {
    const update: UpdateJobInput = {};

    if (input.title !== undefined) update.title = input.title;
    if (input.department !== undefined) update.department = input.department;
    if (input.description !== undefined) update.description = input.description;
    if (input.requirements !== undefined) update.requirements = input.requirements;
    if (input.status !== undefined) update.status = parseStatus(input.status);

    const job = await Job.findByIdAndUpdate(id, update, {
      new: true,
      runValidators: true,
    });

    if (!job) {
      throw new AppError(404, 'Job not found');
    }

    return job;
  },

  async deleteJob(id: string): Promise<void> {
    const job = await Job.findByIdAndDelete(id);
    if (!job) {
      throw new AppError(404, 'Job not found');
    }
  },
};
