import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { User, UserDocument } from './users.model';
import { AuthResponse, JwtPayload, LoginInput, PublicUser, RegisterInput } from './auth.types';
import { config } from '../../shared/config/env';
import { AppError } from '../../shared/middleware/errorHandler';

const SALT_ROUNDS = 10;

function toPublicUser(user: UserDocument): PublicUser {
  return {
    id: user._id.toString(),
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role,
  };
}

function signToken(user: UserDocument): string {
  const payload: JwtPayload = {
    userId: user._id.toString(),
    role: user.role,
  };

  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as SignOptions['expiresIn'],
  });
}

export const authService = {
  async register(input: RegisterInput): Promise<AuthResponse> {
    const existing = await User.findOne({ email: input.email.toLowerCase() });
    if (existing) {
      throw new AppError(409, 'Email is already registered');
    }

    const hashedPassword = await bcrypt.hash(input.password, SALT_ROUNDS);

    const user = await User.create({
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      password: hashedPassword,
      role: input.role,
    });

    return {
      token: signToken(user),
      user: toPublicUser(user),
    };
  },

  async login(input: LoginInput): Promise<AuthResponse> {
    const user = await User.findOne({ email: input.email.toLowerCase() });
    if (!user) {
      throw new AppError(401, 'Invalid email or password');
    }

    const valid = await bcrypt.compare(input.password, user.password);
    if (!valid) {
      throw new AppError(401, 'Invalid email or password');
    }

    return {
      token: signToken(user),
      user: toPublicUser(user),
    };
  },

  async getUserById(userId: string): Promise<PublicUser> {
    const user = await User.findById(userId);
    if (!user) {
      throw new AppError(404, 'User not found');
    }

    return toPublicUser(user);
  },

  verifyToken(token: string): JwtPayload {
    try {
      return jwt.verify(token, config.jwtSecret) as JwtPayload;
    } catch {
      throw new AppError(401, 'Invalid or expired token');
    }
  },
};
