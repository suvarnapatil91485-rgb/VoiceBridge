-- VoiceBridge Supabase PostgreSQL Schema
-- Run this script in the Supabase SQL Editor before starting the backend server.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.transcripts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  original_text TEXT NOT NULL,
  translated_text TEXT NOT NULL DEFAULT '',
  input_language TEXT NOT NULL DEFAULT 'en-US',
  output_language TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast history listing, search, and language filtering
CREATE INDEX IF NOT EXISTS idx_transcripts_created_at
  ON public.transcripts (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_transcripts_input_language
  ON public.transcripts (input_language);

-- Enable Row Level Security; the backend uses SUPABASE_SERVICE_ROLE_KEY
-- and never exposes database credentials to the browser.
ALTER TABLE public.transcripts ENABLE ROW LEVEL SECURITY;
