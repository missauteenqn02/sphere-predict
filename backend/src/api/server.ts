import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';
import marketsRouter from './routes/markets.js';
import playersRouter from './routes/players.js';
import systemRouter from './routes/system.js';

export function createServer() {
  const app = express();

  // Middleware
  app.use(cors({
    origin: config.corsOrigin,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'x-admin-secret'],
  }));

  app.use(express.json());

  // Request logging
  app.use((req: Request, _res: Response, next: NextFunction) => {
    logger.info(`${req.method} ${req.path}`, { query: req.query });
    next();
  });

  // Routes
  app.use('/markets', marketsRouter);
  app.use('/players', playersRouter);
  app.use('/system', systemRouter);

  // Health check (no auth required)
  app.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Global error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    logger.error('Unhandled API error', { error: err.message, stack: err.stack });
    res.status(500).json({
      error: err.message ?? 'Internal server error',
    });
  });

  return app;
}
