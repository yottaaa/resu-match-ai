import dotenv from 'dotenv';

dotenv.config();

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

export const config = {
  port: parseInt(process.env.PORT ?? '3001', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  mongodbUri: requireEnv('MONGODB_URI'),
  uploadDir: process.env.UPLOAD_DIR ?? 'uploads',
  n8nWebhookUrl: requireEnv('N8N_WEBHOOK_URL'),
  n8nCallbackSecret: requireEnv('N8N_CALLBACK_SECRET'),
  publicBaseUrl: process.env.PUBLIC_BASE_URL ?? 'http://localhost:3001',
  jwtSecret: requireEnv('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  n8nChatWebhookUrl: requireEnv('N8N_CHAT_WEBHOOK_URL'),
  n8nChatTimeoutMs: parseInt(process.env.N8N_CHAT_TIMEOUT_MS ?? '120000', 10),
} as const;
