import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import path from 'path';
import multer from 'multer';
import { config } from './shared/config/env';
import { AppError, errorHandler } from './shared/middleware/errorHandler';
import { authRouter } from './modules/auth/auth.routes';
import { jobsRouter } from './modules/jobs/jobs.routes';
import { applicantsRouter } from './modules/applicants/applicants.routes';
import { chatRouter } from './modules/chat/chat.routes';

export function createApp(): Application {
  const app = express();

  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  app.use('/uploads', express.static(path.resolve(config.uploadDir)));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/jobs', jobsRouter);
  app.use('/api/applicants', applicantsRouter);
  app.use('/api/chat', chatRouter);

  app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      next(new AppError(400, err.message));
      return;
    }
    if (err.message === 'Only PDF files are allowed') {
      next(new AppError(400, err.message));
      return;
    }
    next(err);
  });

  app.use(errorHandler);

  return app;
}
