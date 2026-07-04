import mongoose, { Schema, Document, Model } from 'mongoose';

export type JobStatus = 'active' | 'inactive';

export interface IJob {
  title: string;
  department: string;
  description: string;
  requirements: string;
  status: JobStatus;
}

export interface JobDocument extends IJob, Document {
  createdAt: Date;
  updatedAt: Date;
}

const jobSchema = new Schema<JobDocument>(
  {
    title: { type: String, required: true, trim: true },
    department: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    requirements: { type: String, required: true },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
  },
  { timestamps: true },
);

export const Job: Model<JobDocument> =
  mongoose.models.Job ?? mongoose.model<JobDocument>('Job', jobSchema);
