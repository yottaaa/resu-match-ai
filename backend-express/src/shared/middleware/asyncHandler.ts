import { Request, Response, NextFunction } from 'express';
import { AppError } from './errorHandler';

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    fn(req, res, next).catch(next);
  };
}

export function getRouteParam(params: Record<string, string | string[]>, key: string): string {
  const value = params[key];
  if (typeof value !== 'string') {
    throw new AppError(400, `Invalid route parameter: ${key}`);
  }
  return value;
}

export function validateObjectId(id: string): void {
  if (!/^[a-f\d]{24}$/i.test(id)) {
    throw new AppError(400, 'Invalid ID format');
  }
}
