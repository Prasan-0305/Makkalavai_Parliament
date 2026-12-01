import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import fs from 'node:fs';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import authRoutes from './routes/auth';
import mpRoutes from './routes/mps';
import seatingRoutes from './routes/seating';
import liveRoutes from './routes/live';
import archiveRoutes from './routes/archives';
import translationRoutes from './routes/translation';
import analyticsRoutes from './routes/analytics';
import adminRoutes from './routes/admin';

export function createApp() {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: env.corsOrigin.split(',').map((o) => o.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));
  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  fs.mkdirSync(env.uploadDir, { recursive: true });
  app.use('/uploads', express.static(env.uploadDir));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'makkalavai-backend',
      timestamp: new Date().toISOString(),
      demoMode: true,
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/mps', mpRoutes);
  app.use('/api/seating', seatingRoutes);
  app.use('/api/live', liveRoutes);
  app.use('/api/archives', archiveRoutes);
  app.use('/api/translation', translationRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(errorHandler);
  return app;
}
