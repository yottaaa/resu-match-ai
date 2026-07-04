import { Request, Response } from 'express';
import { asyncHandler } from '../../shared/middleware/asyncHandler';
import { AppError } from '../../shared/middleware/errorHandler';
import { chatService } from './chat.service';
import { ChatMessageRequest } from './chat.types';

export const chatController = {
  sendMessage: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const { message, sessionId } = req.body as Partial<ChatMessageRequest>;

    if (!message || typeof message !== 'string' || message.trim() === '') {
      throw new AppError(400, 'message is required');
    }

    if (!sessionId || typeof sessionId !== 'string' || sessionId.trim() === '') {
      throw new AppError(400, 'sessionId is required');
    }

    const result = await chatService.sendMessage({
      message: message.trim(),
      sessionId: sessionId.trim(),
    });

    res.status(200).json(result);
  }),
};
