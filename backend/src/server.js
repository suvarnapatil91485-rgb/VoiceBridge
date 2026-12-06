import dotenv from 'dotenv';
import { createApp } from './app.js';
import { checkSupabaseConnection } from './config/supabase.js';

dotenv.config();

const PORT = Number.parseInt(process.env.PORT || '5000', 10);
const app = createApp();

async function startServer() {
  const dbStatus = await checkSupabaseConnection();
  if (dbStatus.isConnected) {
    console.log('Connected to Supabase PostgreSQL successfully.');
  } else {
    console.warn('Supabase PostgreSQL check:', dbStatus.message);
    console.warn(
      'Server will start so health checks report actual database status, while transcript endpoints require a configured Supabase `transcripts` table.'
    );
  }

  const server = app.listen(PORT, () => {
    console.log(`VoiceBridge API server listening on http://localhost:${PORT}`);
  });

  const shutdown = (signal) => {
    console.log(`\nReceived ${signal}. Closing server...`);
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer();
