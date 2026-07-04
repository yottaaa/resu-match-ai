import { Request, Response, NextFunction } from 'express';
import { config } from '../config/env';
import { AppError } from './errorHandler';

export function n8nCallbackAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const token = req.headers['x-n8n-callback-secret'];

  if (token !== config.n8nCallbackSecret) {
    next(new AppError(401, 'Unauthorized callback'));
    return;
  }

  next();
}
