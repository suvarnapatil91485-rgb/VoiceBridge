import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { checkSupabaseConnection } from './config/supabase.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import transcriptRoutes from './routes/transcriptRoutes.js';
import translateRoutes from './routes/translateRoutes.js';
import { getTranslationConfigStatus } from './services/translationService.js';

export function createApp() {
  const app = express();

  const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} is not allowed by CORS policy.`));
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', async (req, res) => {
    const db = await checkSupabaseConnection();
    const translation = getTranslationConfigStatus();
    const statusCode = db.isConnected ? 200 : 503;

    res.status(statusCode).json({
      success: db.isConnected,
      service: 'voicebridge-backend',
      timestamp: new Date().toISOString(),
      database: db,
      translation,
    });
  });

  app.use('/api/translate', translateRoutes);
  app.use('/api/transcripts', transcriptRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
