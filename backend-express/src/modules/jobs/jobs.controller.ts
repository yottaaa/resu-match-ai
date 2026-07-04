import { Request, Response } from 'express';
import { asyncHandler, getRouteParam, validateObjectId } from '../../shared/middleware/asyncHandler';
import { AppError } from '../../shared/middleware/errorHandler';
import { jobsService } from './jobs.service';
import { applicantsService } from '../applicants/applicants.service';
import { JobStatus } from './jobs.model';

function parseJobBody(body: Record<string, unknown>, requireAll: boolean) {
  const { title, department, description, requirements, status } = body;

  if (requireAll) {
    if (!title || !department || !description || !requirements) {
      throw new AppError(400, 'title, department, description, and requirements are required');
    }
  }

  const parsed: {
    title?: string;
    department?: string;
    description?: string;
    requirements?: string;
    status?: JobStatus;
  } = {};

  if (title !== undefined) parsed.title = String(title);
  if (department !== undefined) parsed.department = String(department);
  if (description !== undefined) parsed.description = String(description);
  if (requirements !== undefined) parsed.requirements = String(requirements);
  if (status !== undefined) {
    if (status !== 'active' && status !== 'inactive') {
      throw new AppError(400, 'status must be active or inactive');
    }
    parsed.status = status;
  }

  return parsed;
}

export const jobsController = {
  listActive: asyncHandler(async (_req: Request, res: Response): Promise<void> => {
    const jobs = await jobsService.findActiveJobs();
    res.json(jobs);
  }),

  getById: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const id = getRouteParam(req.params, 'id');
    validateObjectId(id);

    const job = await jobsService.findActiveById(id);
    if (!job) {
      throw new AppError(404, 'Job not found');
    }

    res.json(job);
  }),

  listForRecruiter: asyncHandler(async (_req: Request, res: Response): Promise<void> => {
    const jobs = await jobsService.findAllJobs();
    const jobsWithMetrics = await Promise.all(
      jobs.map(async (job) => {
        const metrics = await applicantsService.getMetricsForJob(job._id.toString());
        return { ...job.toObject(), metrics };
      }),
    );
    res.json(jobsWithMetrics);
  }),

  getRecruiterJobDetail: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const id = getRouteParam(req.params, 'id');
    validateObjectId(id);

    const job = await jobsService.findById(id);
    if (!job) {
      throw new AppError(404, 'Job not found');
    }

    const [metrics, applicants] = await Promise.all([
      applicantsService.getMetricsForJob(id),
      applicantsService.findByJobSortedByScore(id),
    ]);

    res.json({
      job,
      metrics,
      applicants,
    });
  }),

  createJob: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const input = parseJobBody(req.body as Record<string, unknown>, true);
    const job = await jobsService.createJob({
      title: input.title!,
      department: input.department!,
      description: input.description!,
      requirements: input.requirements!,
      status: input.status ?? 'active',
    });

    res.status(201).json(job);
  }),

  updateJob: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const id = getRouteParam(req.params, 'id');
    validateObjectId(id);

    const input = parseJobBody(req.body as Record<string, unknown>, false);
    if (Object.keys(input).length === 0) {
      throw new AppError(400, 'At least one field is required to update');
    }

    const job = await jobsService.updateJob(id, input);
    res.json(job);
  }),

  deleteJob: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const id = getRouteParam(req.params, 'id');
    validateObjectId(id);

    await jobsService.deleteJob(id);
    res.json({ message: 'Job deleted successfully' });
  }),
};
