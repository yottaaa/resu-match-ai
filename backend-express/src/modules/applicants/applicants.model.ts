import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export type ApplicantStatus = 'applied' | 'reviewing' | 'matched' | 'rejected';

export interface IApplicant {
  firstName: string;
  lastName: string;
  email: string;
  resumeUrl: string;
  jobId: Types.ObjectId;
  userId?: Types.ObjectId;
  status: ApplicantStatus;
  aiScore?: number;
  aiReason?: string;
}

export interface ApplicantDocument extends IApplicant, Document {
  createdAt: Date;
  updatedAt: Date;
}

const applicantSchema = new Schema<ApplicantDocument>(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    resumeUrl: { type: String, required: true },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    status: {
      type: String,
      enum: ['applied', 'reviewing', 'matched', 'rejected'],
      default: 'applied',
    },
    aiScore: { type: Number, min: 0, max: 100 },
    aiReason: { type: String },
  },
  { timestamps: true },
);

applicantSchema.index({ jobId: 1, aiScore: -1 });
applicantSchema.index({ userId: 1, createdAt: -1 });
applicantSchema.index({ email: 1, jobId: 1 });

export const Applicant: Model<ApplicantDocument> =
  mongoose.models.Applicant ??
  mongoose.model<ApplicantDocument>('Applicant', applicantSchema);
