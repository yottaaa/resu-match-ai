import { Router } from 'express';
import { chatController } from './chat.controller';

export const chatRouter = Router();

chatRouter.post('/message', chatController.sendMessage);
