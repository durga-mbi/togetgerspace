import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { CONSTANTS } from './config/constants';
import { logger } from './utils/logger';
import { connectMongoDB } from './database/mongodb';
import { connectRedis } from './database/redis';
import { errorMiddleware } from './middleware/error.middleware';
import { generalRateLimit } from './middleware/rateLimit.middleware';
import authRoutes from './modules/auth/auth.routes';
import coupleRoutes from './modules/couples/couple.routes';
import messageRoutes from './modules/messages/message.routes';
import roomRoutes from './modules/rooms/room.routes';

const app = express();
app.set('trust proxy', 1);

// ─── Security ─────────────────────────────────────────────
app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        origin === env.FRONTEND_URL ||
        origin === 'https://localhost' ||
        origin === 'http://localhost' ||
        origin === 'capacitor://localhost' ||
        origin.startsWith('http://localhost:')
      ) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true, // Allow cookies (refresh token)
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);

// ─── Parsing ──────────────────────────────────────────────
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());

// ─── Logging ──────────────────────────────────────────────
app.use(
  morgan(env.isDev ? 'dev' : 'combined', {
    stream: { write: (msg) => logger.http(msg.trim()) },
  }),
);

// ─── Rate limiting ────────────────────────────────────────
app.use(`${CONSTANTS.API_PREFIX}/`, generalRateLimit);

// ─── Health check ─────────────────────────────────────────
app.get(`${CONSTANTS.API_PREFIX}/health`, (_req, res) => {
  res.json({
    success: true,
    data: {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      environment: env.NODE_ENV,
    },
  });
});

// ─── API Routes ───────────────────────────────────────────
app.use(`${CONSTANTS.API_PREFIX}/auth`, authRoutes);
app.use(`${CONSTANTS.API_PREFIX}/couple`, coupleRoutes);
app.use(`${CONSTANTS.API_PREFIX}/messages`, messageRoutes);
app.use(`${CONSTANTS.API_PREFIX}/rooms`, roomRoutes);

// ─── 404 Handler ──────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route not found',
    code: 'NOT_FOUND',
  });
});

import http from 'http';
import { SocketServer } from './realtime/socket';

// ─── Global Error Handler ─────────────────────────────────
app.use(errorMiddleware);

// ─── HTTP + Socket Server ─────────────────────────────────
const httpServer = http.createServer(app);
SocketServer.init(httpServer);

// ─── Bootstrap ────────────────────────────────────────────
const start = async (): Promise<void> => {
  try {
    await connectMongoDB();
    connectRedis();

    httpServer.listen(env.PORT, () => {
      logger.info(`🚀 TogetherSpace API & Realtime Server running on http://localhost:${env.PORT}`);
      logger.info(`📡 Environment: ${env.NODE_ENV}`);
      logger.info(`🔗 API prefix: ${CONSTANTS.API_PREFIX}`);
    });
  } catch (error) {
    logger.error('Failed to start server', { error });
    process.exit(1);
  }
};

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received. Shutting down gracefully...');
  httpServer.close(() => process.exit(0));
});

process.on('SIGINT', () => {
  logger.info('SIGINT received. Shutting down gracefully...');
  httpServer.close(() => process.exit(0));
});

start();

export default app;
