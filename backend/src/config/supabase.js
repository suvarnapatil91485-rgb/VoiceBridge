import { createClient } from '@supabase/supabase-js';

let cachedClient = null;
let cachedKey = '';

function readSupabaseEnv() {
  const rawUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const url = rawUrl.replace(/\/rest\/v1$/i, '');
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return { url, serviceRoleKey };
}

export function isSupabaseConfigured() {
  const { url, serviceRoleKey } = readSupabaseEnv();
  return Boolean(url && serviceRoleKey);
}

/**
 * Returns a configured Supabase admin client using backend-only service role credentials.
 * Returns null if SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing or invalid.
 */
export function getSupabaseClient() {
  const { url, serviceRoleKey } = readSupabaseEnv();
  if (!url || !serviceRoleKey) {
    return null;
  }

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const cacheSignature = `${url}::${serviceRoleKey}`;
  if (cachedClient && cachedKey === cacheSignature) {
    return cachedClient;
  }

  cachedClient = createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  cachedKey = cacheSignature;
  return cachedClient;
}

/**
 * Performs a real query against the `transcripts` table in Supabase PostgreSQL
 * to verify live connectivity and schema availability.
 */
export async function checkSupabaseConnection() {
  const { url, serviceRoleKey } = readSupabaseEnv();
  if (!url || !serviceRoleKey) {
    return {
      provider: 'supabase-postgresql',
      configured: false,
      isConnected: false,
      status: 'unconfigured',
      message: 'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in backend/.env.',
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    return {
      provider: 'supabase-postgresql',
      configured: false,
      isConnected: false,
      status: 'invalid_config',
      message: 'SUPABASE_URL must be a valid http(s) URL.',
    };
  }

  try {
    const { error } = await client
      .from('transcripts')
      .select('id', { head: true, count: 'exact' });

    if (error) {
      return {
        provider: 'supabase-postgresql',
        configured: true,
        isConnected: false,
        status: 'error',
        message: error.message,
        code: error.code || null,
      };
    }

    return {
      provider: 'supabase-postgresql',
      configured: true,
      isConnected: true,
      status: 'connected',
      message: 'Connected to Supabase PostgreSQL.',
    };
  } catch (err) {
    return {
      provider: 'supabase-postgresql',
      configured: true,
      isConnected: false,
      status: 'unreachable',
      message: err instanceof Error ? err.message : 'Unable to reach Supabase PostgreSQL.',
    };
  }
}
