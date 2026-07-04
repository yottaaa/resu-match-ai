import fs from 'fs';
import path from 'path';
import { createApp } from './app';
import { config } from './shared/config/env';
import { connectDatabase } from './shared/database/connection';

async function bootstrap(): Promise<void> {
  const uploadPath = path.resolve(config.uploadDir);
  if (!fs.existsSync(uploadPath)) {
    fs.mkdirSync(uploadPath, { recursive: true });
  }

  await connectDatabase();

  const app = createApp();

  app.listen(config.port, () => {
    console.log(`Server running on http://localhost:${config.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
