-- VoiceBridge Supabase PostgreSQL Schema (Non-destructive)
-- Run this script in the Supabase SQL Editor before starting the backend server.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.transcripts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  original_text TEXT NOT NULL,
  translated_text TEXT NOT NULL DEFAULT '',
  input_language TEXT NOT NULL DEFAULT 'en-US',
  output_language TEXT NOT NULL DEFAULT '',
  session_id TEXT NOT NULL DEFAULT '',
  session_title TEXT NOT NULL DEFAULT 'VoiceBridge Session',
  source TEXT NOT NULL DEFAULT 'speech-to-text',
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Safely add columns if `public.transcripts` already existed without losing data
ALTER TABLE public.transcripts
  ADD COLUMN IF NOT EXISTS session_id TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS session_title TEXT NOT NULL DEFAULT 'VoiceBridge Session',
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'speech-to-text',
  ADD COLUMN IF NOT EXISTS duration_seconds INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS user_agent TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Keep updated_at current automatically on row updates
CREATE OR REPLACE FUNCTION public.set_transcripts_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_transcripts_updated_at ON public.transcripts;
CREATE TRIGGER trg_transcripts_updated_at
  BEFORE UPDATE ON public.transcripts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_transcripts_updated_at();

-- Indexes for fast history listing, search, and language filtering
CREATE INDEX IF NOT EXISTS idx_transcripts_created_at
  ON public.transcripts (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_transcripts_input_language
  ON public.transcripts (input_language);

CREATE INDEX IF NOT EXISTS idx_transcripts_session_id
  ON public.transcripts (session_id);

-- Enable Row Level Security; the backend uses SUPABASE_SERVICE_ROLE_KEY
-- server-side only and never exposes database credentials to the browser.
ALTER TABLE public.transcripts ENABLE ROW LEVEL SECURITY;
