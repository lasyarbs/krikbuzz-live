import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';
import { HttpError, requireAuth, asyncRoute } from './middleware/http.js';
import { UserModel } from './models/index.js';
import authRouter from './modules/auth/router.js';
import matchRouter from './modules/matches/router.js';
import predictionRouter from './modules/predictions/router.js';
import chatRouter from './modules/chat/router.js';
import leaderboardRouter from './modules/leaderboard/router.js';
import aiRouter from './modules/ai/router.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_ORIGIN.split(',').map((item) => item.trim()), credentials: true }));
  app.use(express.json({ limit: '32kb' }));
  app.use(pinoHttp({ logger }));
  app.use('/api', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false }));
  app.use('/api/auth', rateLimit({ windowMs: 15 * 60_000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false }));
  app.get('/api/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));
  app.get('/api/auth/me', requireAuth, asyncRoute(async (req, res) => {
    const user = await UserModel.findById(req.user!.id).select('name email avatarUrl bio createdAt').lean();
    if (!user) throw new HttpError(404, 'User not found');
    res.json({ user });
  }));
  app.use('/api/auth', authRouter);
  app.use('/api/matches', matchRouter);
  app.use('/api/predictions', predictionRouter);
  app.use('/api/chat', chatRouter);
  app.use('/api/leaderboard', leaderboardRouter);
  app.use('/api/ask', aiRouter);
  app.use((_req, res) => res.status(404).json({ error: 'Route not found' }));
  app.use((error: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
    const status = error instanceof HttpError ? error.status : 500;
    const message = error instanceof HttpError ? error.message : 'Internal server error';
    req.log?.error({ error }, 'request failed');
    if ('headersSent' in res && res.headersSent) return next(error);
    res.status(status).json({ error: message });
  });
  return app;
}
