import { Request, Response, NextFunction } from 'express';
import { authService } from '../../modules/auth/auth.service';
import { AppError } from './errorHandler';
import { JwtPayload } from '../../modules/auth/auth.types';

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;

  if (!header?.startsWith('Bearer ')) {
    next(new AppError(401, 'Authentication required'));
    return;
  }

  const token = header.slice(7);
  req.user = authService.verifyToken(token);
  next();
}
