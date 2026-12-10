import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { checkSupabaseConnection } from './config/supabase.js';
import { errorHandler, notFoundHandler, AppError } from './middleware/errorHandler.js';
import sttRoutes from './routes/sttRoutes.js';
import transcriptRoutes from './routes/transcriptRoutes.js';
import translateRoutes from './routes/translateRoutes.js';
import { getSttConfigStatus } from './services/sttService.js';
import { getTranslationConfigStatus } from './services/translationService.js';

export function createApp() {
  const app = express();

  const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        const normalizedOrigin = origin ? origin.replace(/\/+$/, '') : '';
        if (
          !origin ||
          allowedOrigins.includes('*') ||
          allowedOrigins.includes(normalizedOrigin)
        ) {
          return callback(null, true);
        }
        return callback(new AppError(`Origin ${origin} is not allowed by CORS policy.`, 403, 'CORS_NOT_ALLOWED'));
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '1mb' }));

  app.get('/', (req, res) => {
    res.status(200).json({
      success: true,
      service: 'voicebridge-backend',
      message: 'VoiceBridge API is running.',
      health: '/api/health',
    });
  });

  app.get('/api/health', async (req, res) => {
    const db = await checkSupabaseConnection();
    const translation = getTranslationConfigStatus();
    const stt = getSttConfigStatus();
    const statusCode = db.isConnected ? 200 : 503;

    res.status(statusCode).json({
      success: db.isConnected,
      service: 'voicebridge-backend',
      timestamp: new Date().toISOString(),
      database: db,
      translation,
      stt,
    });
  });

  app.use('/api/stt', sttRoutes);
  app.use('/api/translate', translateRoutes);
  app.use('/api/transcripts', transcriptRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
