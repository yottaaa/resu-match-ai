import { config } from '../../shared/config/env';
import { AppError } from '../../shared/middleware/errorHandler';
import {
  ChatMessageRequest,
  ChatMessageResponse,
  N8nChatWebhookPayload,
} from './chat.types';

const EMPTY_REPLY_FALLBACK =
  "I'm sorry, I couldn't generate a response right now. Please try again.";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function pickText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
}

function extractOutputFromData(data: unknown): string | undefined {
  if (Array.isArray(data)) {
    for (const item of data) {
      if (isRecord(item)) {
        const output = pickText(item.output);
        if (output) return output;
      }
    }
    return undefined;
  }

  if (isRecord(data)) {
    return pickText(data.output) ?? pickText(data.text);
  }

  return undefined;
}

export function parseN8nChatReply(body: unknown): string {
  if (isRecord(body)) {
    if (body.data !== undefined) {
      const fromData = extractOutputFromData(body.data);
      if (fromData) return fromData;
    }

    const rootOutput = pickText(body.output);
    if (rootOutput) return rootOutput;

    const rootText = pickText(body.text);
    if (rootText) return rootText;
  }

  if (Array.isArray(body)) {
    const fromArray = extractOutputFromData(body);
    if (fromArray) return fromArray;
  }

  if (typeof body === 'string' && body.trim() !== '') {
    return body.trim();
  }

  return EMPTY_REPLY_FALLBACK;
}

export const chatService = {
  async sendMessage(input: ChatMessageRequest): Promise<ChatMessageResponse> {
    const payload: N8nChatWebhookPayload = {
      chatInput: input.message,
      sessionId: input.sessionId,
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), config.n8nChatTimeoutMs);

    try {
      const response = await fetch(config.n8nChatWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new AppError(502, `n8n chat webhook failed: ${response.status} ${errorBody}`);
      }

      const data = (await response.json()) as unknown;
      const text = parseN8nChatReply(data);

      return {
        sessionId: input.sessionId,
        text: text || EMPTY_REPLY_FALLBACK,
      };
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      if (error instanceof Error && error.name === 'AbortError') {
        throw new AppError(504, 'n8n chat webhook timed out');
      }

      throw new AppError(502, 'Failed to reach n8n chat webhook');
    } finally {
      clearTimeout(timeout);
    }
  },
};
