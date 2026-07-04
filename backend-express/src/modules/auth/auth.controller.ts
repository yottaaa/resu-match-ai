import { Request, Response } from 'express';
import { asyncHandler } from '../../shared/middleware/asyncHandler';
import { AppError } from '../../shared/middleware/errorHandler';
import { authService } from './auth.service';
import { UserRole } from './users.model';

function parseRole(value: unknown): UserRole {
  if (value === 'candidate' || value === 'recruiter') {
    return value;
  }
  throw new AppError(400, 'role must be candidate or recruiter');
}

export const authController = {
  register: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const { firstName, lastName, email, password, role } = req.body as Record<string, unknown>;

    if (!firstName || !lastName || !email || !password || !role) {
      throw new AppError(400, 'firstName, lastName, email, password, and role are required');
    }

    if (typeof password !== 'string' || password.length < 8) {
      throw new AppError(400, 'Password must be at least 8 characters');
    }

    const result = await authService.register({
      firstName: String(firstName),
      lastName: String(lastName),
      email: String(email),
      password,
      role: parseRole(role),
    });

    res.status(201).json(result);
  }),

  login: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const { email, password } = req.body as Record<string, unknown>;

    if (!email || !password) {
      throw new AppError(400, 'email and password are required');
    }

    const result = await authService.login({
      email: String(email),
      password: String(password),
    });

    res.json(result);
  }),

  me: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new AppError(401, 'Not authenticated');
    }

    const user = await authService.getUserById(req.user.userId);
    res.json({ user });
  }),
};
