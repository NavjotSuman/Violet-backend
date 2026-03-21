import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import mongoose from 'mongoose';
import { getRedis } from './config/redis';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware';

// ── Module routers ─────────────────────────────────────────────────────────────
import authRoutes   from './modules/auth/auth.routes';
import userRoutes   from './modules/user/user.routes';
import matchRoutes  from './modules/match/match.routes';   // Step 3.1+ ✅
// import chatRoutes   from './modules/chat/chat.routes';   // Step 4.1+
import safetyRoutes from './modules/safety/safety.routes'; // Step 3.4 ✅

const app = express();

// Disable ETag so dynamic API responses never return 304 (which would replay
// a stale cached body — especially harmful for discover which changes often).
app.set('etag', false);

// ── Core middleware ────────────────────────────────────────────────────────────
app.use(helmet());
app.use(cors());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ── Health check ───────────────────────────────────────────────────────────────
app.get('/api/health', async (_req: Request, res: Response) => {
  const dbState = mongoose.connection.readyState;
  // 0 = disconnected | 1 = connected | 2 = connecting | 3 = disconnecting
  const dbStatus = dbState === 1 ? 'connected' : 'disconnected';

  let redisStatus = 'disconnected';
  try {
    const redis = getRedis();
    await redis.ping();
    redisStatus = 'connected';
  } catch {
    redisStatus = 'disconnected';
  }

  const healthy = dbStatus === 'connected' && redisStatus === 'connected';

  res.status(healthy ? 200 : 503).json({
    success: healthy,
    status: healthy ? 'ok' : 'degraded',
    db: dbStatus,
    redis: redisStatus,
    env: process.env.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});

// ── API routes (uncommented as each step is completed) ────────────────────────
app.use('/api/auth',   authRoutes);
app.use('/api/users',  userRoutes);
app.use('/api/match',  matchRoutes);
// app.use('/api/chat',   chatRoutes);
app.use('/api/safety', safetyRoutes);

// ── 404 + global error handler (must be last) ─────────────────────────────────
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
