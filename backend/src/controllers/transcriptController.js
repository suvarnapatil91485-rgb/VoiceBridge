import { AppError, mapSupabaseError } from '../middleware/errorHandler.js';

const TRANSCRIPT_COLUMNS =
  'id, original_text, translated_text, input_language, output_language, session_id, session_title, source, duration_seconds, user_agent, created_at, updated_at';

function computeTextMetrics(text) {
  const trimmed = typeof text === 'string' ? text.trim() : '';
  return {
    wordCount: trimmed ? trimmed.split(/\s+/).length : 0,
    characterCount: typeof text === 'string' ? text.length : 0,
  };
}

function formatTranscriptRow(row) {
  const metrics = computeTextMetrics(row.original_text || '');
  return {
    id: row.id,
    original_text: row.original_text,
    translated_text: row.translated_text || '',
    input_language: row.input_language,
    output_language: row.output_language || '',
    session_id: row.session_id || '',
    session_title: row.session_title || 'VoiceBridge Session',
    source: row.source === 'text-to-speech' ? 'text-to-speech' : 'speech-to-text',
    duration_seconds: Number.isFinite(Number(row.duration_seconds))
      ? Number(row.duration_seconds)
      : 0,
    user_agent: row.user_agent || '',
    created_at: row.created_at,
    updated_at: row.updated_at || row.created_at,
    wordCount: metrics.wordCount,
    characterCount: metrics.characterCount,
  };
}

function sanitizePostgrestSearch(raw) {
  return raw.replace(/[,()*%\\]/g, ' ').trim();
}

/**
 * GET /api/transcripts
 * Retrieve saved transcripts from Supabase PostgreSQL.
 */
export async function getTranscripts(req, res, next) {
  try {
    const {
      language,
      search,
      page = '1',
      limit = '50',
    } = req.query;

    const parsedPage = Math.max(1, Number.parseInt(String(page), 10) || 1);
    const parsedLimit = Math.min(100, Math.max(1, Number.parseInt(String(limit), 10) || 50));
    const from = (parsedPage - 1) * parsedLimit;
    const to = from + parsedLimit - 1;

    let query = req.supabase
      .from('transcripts')
      .select(TRANSCRIPT_COLUMNS, {
        count: 'exact',
      })
      .order('created_at', { ascending: false })
      .range(from, to);

    if (typeof language === 'string' && language.trim() && language !== 'all') {
      const lang = language.trim().replace(/[^a-zA-Z0-9-]/g, '');
      if (lang) {
        query = query.or(`input_language.eq.${lang},output_language.eq.${lang}`);
      }
    }

    if (typeof search === 'string' && search.trim()) {
      const safeTerm = sanitizePostgrestSearch(search);
      if (safeTerm) {
        query = query.or(
          `original_text.ilike.%${safeTerm}%,translated_text.ilike.%${safeTerm}%,session_title.ilike.%${safeTerm}%`
        );
      }
    }

    const { data, count, error } = await query;

    if (error) {
      return next(mapSupabaseError(error, 'Failed to retrieve transcripts from Supabase.'));
    }

    const total = count ?? 0;

    return res.status(200).json({
      success: true,
      data: (data || []).map(formatTranscriptRow),
      pagination: {
        page: parsedPage,
        limit: parsedLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / parsedLimit)),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/transcripts/:id
 * Retrieve a single transcript record by UUID.
 */
export async function getTranscriptById(req, res, next) {
  try {
    const { data, error } = await req.supabase
      .from('transcripts')
      .select(TRANSCRIPT_COLUMNS)
      .eq('id', req.params.id)
      .maybeSingle();

    if (error) {
      return next(mapSupabaseError(error, 'Failed to retrieve transcript from Supabase.'));
    }

    if (!data) {
      return next(new AppError('Transcript not found.', 404, 'TRANSCRIPT_NOT_FOUND'));
    }

    return res.status(200).json({
      success: true,
      data: formatTranscriptRow(data),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/transcripts
 * Save a new transcript record into Supabase PostgreSQL.
 */
export async function createTranscript(req, res, next) {
  try {
    const {
      original_text,
      translated_text = '',
      input_language = 'en-US',
      output_language = '',
      session_id = '',
      session_title = 'VoiceBridge Session',
      source = 'speech-to-text',
      duration_seconds = 0,
      user_agent = '',
    } = req.body;

    const payload = {
      original_text: original_text.trim(),
      translated_text: typeof translated_text === 'string' ? translated_text.trim() : '',
      input_language: input_language.trim(),
      output_language: typeof output_language === 'string' ? output_language.trim() : '',
      session_id: typeof session_id === 'string' ? session_id.trim() : '',
      session_title:
        typeof session_title === 'string' && session_title.trim()
          ? session_title.trim()
          : 'VoiceBridge Session',
      source: source === 'text-to-speech' ? 'text-to-speech' : 'speech-to-text',
      duration_seconds: Math.max(0, Math.round(Number(duration_seconds) || 0)),
      user_agent: typeof user_agent === 'string' ? user_agent.slice(0, 500) : '',
    };

    const { data, error } = await req.supabase
      .from('transcripts')
      .insert(payload)
      .select(TRANSCRIPT_COLUMNS)
      .single();

    if (error) {
      return next(mapSupabaseError(error, 'Failed to save transcript to Supabase.'));
    }

    return res.status(201).json({
      success: true,
      data: formatTranscriptRow(data),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PUT / PATCH /api/transcripts/:id
 * Update an existing transcript record in Supabase PostgreSQL.
 */
export async function updateTranscript(req, res, next) {
  try {
    const {
      original_text,
      translated_text,
      input_language,
      output_language,
      session_title,
      source,
      duration_seconds,
    } = req.body;
    const updates = {
      updated_at: new Date().toISOString(),
    };

    if (original_text !== undefined) {
      updates.original_text = original_text.trim();
    }
    if (translated_text !== undefined) {
      updates.translated_text = translated_text.trim();
    }
    if (input_language !== undefined) {
      updates.input_language = input_language.trim();
    }
    if (output_language !== undefined) {
      updates.output_language = output_language.trim();
    }
    if (session_title !== undefined) {
      updates.session_title = session_title.trim() || 'VoiceBridge Session';
    }
    if (source !== undefined) {
      updates.source = source.trim();
    }
    if (duration_seconds !== undefined) {
      updates.duration_seconds = Math.max(0, Math.round(Number(duration_seconds) || 0));
    }

    const { data, error } = await req.supabase
      .from('transcripts')
      .update(updates)
      .eq('id', req.params.id)
      .select(TRANSCRIPT_COLUMNS)
      .maybeSingle();

    if (error) {
      return next(mapSupabaseError(error, 'Failed to update transcript in Supabase.'));
    }

    if (!data) {
      return next(new AppError('Transcript not found.', 404, 'TRANSCRIPT_NOT_FOUND'));
    }

    return res.status(200).json({
      success: true,
      data: formatTranscriptRow(data),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/transcripts/:id
 * Delete a saved transcript record from Supabase PostgreSQL.
 */
export async function deleteTranscript(req, res, next) {
  try {
    const { data, error } = await req.supabase
      .from('transcripts')
      .delete()
      .eq('id', req.params.id)
      .select('id')
      .maybeSingle();

    if (error) {
      return next(mapSupabaseError(error, 'Failed to delete transcript from Supabase.'));
    }

    if (!data) {
      return next(new AppError('Transcript not found.', 404, 'TRANSCRIPT_NOT_FOUND'));
    }

    return res.status(200).json({
      success: true,
      message: 'Transcript deleted successfully.',
      data: { id: data.id },
    });
  } catch (error) {
    return next(error);
  }
}
