import assert from 'node:assert/strict';
import test from 'node:test';
import dotenv from 'dotenv';
import { createApp } from '../src/app.js';
import { checkSupabaseConnection, getSupabaseClient } from '../src/config/supabase.js';
import { normalizeSttLanguage } from '../src/services/sttService.js';
import { splitTextIntoChunks } from '../src/services/translationService.js';

dotenv.config();

let server;
let baseUrl = '';
let dbAvailable = false;
const testSessionId = `test-session-${Date.now()}`;

test.before(async () => {
  const dbStatus = await checkSupabaseConnection();
  dbAvailable = dbStatus.isConnected;

  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (dbAvailable) {
    const client = getSupabaseClient();
    if (client) {
      await client.from('transcripts').delete().eq('session_id', testSessionId);
    }
  }
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('GET / and GET /api/health return structured service and Supabase status', async () => {
  const rootRes = await fetch(`${baseUrl}/`);
  const rootBody = await rootRes.json();
  assert.equal(rootRes.status, 200);
  assert.equal(rootBody.success, true);
  assert.equal(rootBody.service, 'voicebridge-backend');

  const res = await fetch(`${baseUrl}/api/health`);
  const body = await res.json();

  assert.equal(body.service, 'voicebridge-backend');
  assert.equal(body.database.provider, 'supabase-postgresql');
  assert.equal(typeof body.database.status, 'string');
  assert.equal(body.database.isConnected, dbAvailable);
  assert.equal(typeof body.stt.configured, 'boolean');
  assert.equal(res.status, dbAvailable ? 200 : 503);
});

test('Unknown routes return 404 JSON error and malformed JSON returns 400', async () => {
  const res = await fetch(`${baseUrl}/api/does-not-exist`);
  const body = await res.json();

  assert.equal(res.status, 404);
  assert.equal(body.success, false);
  assert.equal(body.error.code, 'ROUTE_NOT_FOUND');

  const badJsonRes = await fetch(`${baseUrl}/api/translate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"text": ',
  });
  const badJsonBody = await badJsonRes.json();
  assert.equal(badJsonRes.status, 400);
  assert.equal(badJsonBody.error.code, 'INVALID_JSON');
});

test('CORS handles trailing slashes in CORS_ORIGIN and rejects disallowed origins', async () => {
  const prevCors = process.env.CORS_ORIGIN;
  process.env.CORS_ORIGIN = 'https://voicebridge.vercel.app/';

  const tempApp = createApp();
  let tempServer;
  try {
    const tempBase = await new Promise((resolve) => {
      tempServer = tempApp.listen(0, '127.0.0.1', () => {
        const addr = tempServer.address();
        resolve(`http://127.0.0.1:${addr.port}`);
      });
    });

    const allowedRes = await fetch(`${tempBase}/`, {
      headers: { Origin: 'https://voicebridge.vercel.app' },
    });
    assert.equal(allowedRes.status, 200);
    assert.equal(
      allowedRes.headers.get('access-control-allow-origin'),
      'https://voicebridge.vercel.app'
    );

    const blockedRes = await fetch(`${tempBase}/`, {
      headers: { Origin: 'https://untrusted.example.com' },
    });
    assert.equal(blockedRes.status, 403);
  } finally {
    if (tempServer) {
      await new Promise((resolve) => tempServer.close(resolve));
    }
    if (prevCors === undefined) {
      delete process.env.CORS_ORIGIN;
    } else {
      process.env.CORS_ORIGIN = prevCors;
    }
  }
});

test('Transcripts CRUD and validation against live Supabase PostgreSQL when connected', async (t) => {
  if (!dbAvailable) {
    const res = await fetch(`${baseUrl}/api/transcripts`);
    const body = await res.json();
    assert.equal(res.status, 503);
    assert.ok(['DATABASE_UNAVAILABLE', 'DATABASE_SCHEMA_MISSING', 'DATABASE_ERROR', 'DATABASE_AUTH_ERROR'].includes(body.error.code));
    t.skip('Supabase PostgreSQL is not configured/connected in this environment; verified 503 error handling.');
    return;
  }

  // 1. Input validation: empty original_text
  const invalidRes = await fetch(`${baseUrl}/api/transcripts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ original_text: '   ', input_language: 'en-US' }),
  });
  assert.equal(invalidRes.status, 400);

  // 2. Input validation: invalid UUID
  const badIdRes = await fetch(`${baseUrl}/api/transcripts/not-a-uuid`);
  assert.equal(badIdRes.status, 400);

  // 3. Create transcript
  const createRes = await fetch(`${baseUrl}/api/transcripts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      original_text: 'Hello from VoiceBridge automated test.',
      translated_text: 'नमस्ते वॉइसब्रिज स्वचालित परीक्षण से।',
      input_language: 'en-US',
      output_language: 'hi-IN',
      session_id: testSessionId,
      session_title: 'Automated Test Session',
      source: 'speech-to-text',
      duration_seconds: 12,
    }),
  });
  const createdBody = await createRes.json();
  assert.equal(createRes.status, 201);
  assert.equal(createdBody.success, true);
  assert.equal(createdBody.data.wordCount, 5);
  assert.equal(createdBody.data.session_title, 'Automated Test Session');
  assert.equal(createdBody.data.source, 'speech-to-text');
  const createdId = createdBody.data.id;

  // 4. List & search transcripts
  const listRes = await fetch(`${baseUrl}/api/transcripts?search=VoiceBridge&language=en-US`);
  const listBody = await listRes.json();
  assert.equal(listRes.status, 200);
  assert.ok(listBody.data.some((item) => item.id === createdId));

  // 5. Get by ID
  const getRes = await fetch(`${baseUrl}/api/transcripts/${createdId}`);
  const getBody = await getRes.json();
  assert.equal(getRes.status, 200);
  assert.equal(getBody.data.id, createdId);

  // 6. Update transcript
  const updateRes = await fetch(`${baseUrl}/api/transcripts/${createdId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      original_text: 'Updated transcript text for VoiceBridge.',
      session_title: 'Updated Test Session',
    }),
  });
  const updateBody = await updateRes.json();
  assert.equal(updateRes.status, 200);
  assert.equal(updateBody.data.original_text, 'Updated transcript text for VoiceBridge.');
  assert.equal(updateBody.data.session_title, 'Updated Test Session');

  // 7. Delete transcript
  const deleteRes = await fetch(`${baseUrl}/api/transcripts/${createdId}`, {
    method: 'DELETE',
  });
  assert.equal(deleteRes.status, 200);

  // 8. Verify 404 after delete
  const afterDeleteRes = await fetch(`${baseUrl}/api/transcripts/${createdId}`);
  assert.equal(afterDeleteRes.status, 404);
});

test('splitTextIntoChunks respects UTF-8 byte limits for multi-byte scripts', () => {
  const kannadaSentence = 'ನಮಸ್ಕಾರ ಇದು ವಾಯ್ಸ್‌ಬ್ರಿಡ್ಜ್ ಕನ್ನಡ ಪರೀಕ್ಷಾ ವಾಕ್ಯವಾಗಿದೆ '.repeat(15);
  const chunks = splitTextIntoChunks(kannadaSentence, 450);
  assert.ok(chunks.length > 1);
  for (const chunk of chunks) {
    assert.ok(Buffer.byteLength(chunk, 'utf8') <= 450);
  }
});

test('POST /api/translate validates inputs and handles same-language passthrough', async () => {
  const emptyRes = await fetch(`${baseUrl}/api/translate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: '   ', sourceLanguage: 'en-US', targetLanguage: 'kn-IN' }),
  });
  assert.equal(emptyRes.status, 400);

  const badLangRes = await fetch(`${baseUrl}/api/translate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'Hello', sourceLanguage: 'invalid lang!', targetLanguage: 'hi-IN' }),
  });
  assert.equal(badLangRes.status, 400);

  const sameLangRes = await fetch(`${baseUrl}/api/translate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'Hello world', sourceLanguage: 'en-US', targetLanguage: 'en-IN' }),
  });
  const sameLangBody = await sameLangRes.json();
  assert.equal(sameLangRes.status, 200);
  assert.equal(sameLangBody.data.translatedText, 'Hello world');
  assert.equal(sameLangBody.data.wasTranslated, false);
});

test('POST /api/translate returns 503 when translation provider is unconfigured', async () => {
  const prevProvider = process.env.TRANSLATION_PROVIDER;
  process.env.TRANSLATION_PROVIDER = '';
  try {
    const res = await fetch(`${baseUrl}/api/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Hello', sourceLanguage: 'en-US', targetLanguage: 'hi-IN' }),
    });
    const body = await res.json();
    assert.equal(res.status, 503);
    assert.equal(body.error.code, 'TRANSLATION_NOT_CONFIGURED');
  } finally {
    if (prevProvider === undefined) {
      delete process.env.TRANSLATION_PROVIDER;
    } else {
      process.env.TRANSLATION_PROVIDER = prevProvider;
    }
  }
});

test('POST /api/translate translates text using configured external translation API', async (t) => {
  const prevProvider = process.env.TRANSLATION_PROVIDER;
  process.env.TRANSLATION_PROVIDER = process.env.TRANSLATION_PROVIDER || 'mymemory';
  try {
    const res = await fetch(`${baseUrl}/api/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: 'Good morning',
        sourceLanguage: 'en-US',
        targetLanguage: 'hi-IN',
      }),
    });
    const body = await res.json();
    if (res.status === 503 || res.status === 504) {
      t.skip(`External translation API unreachable in this environment (${body.error?.message}).`);
      return;
    }
    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.wasTranslated, true);
    assert.ok(body.data.translatedText.length > 0);
  } finally {
    if (prevProvider === undefined) {
      delete process.env.TRANSLATION_PROVIDER;
    } else {
      process.env.TRANSLATION_PROVIDER = prevProvider;
    }
  }
});

test('POST /api/stt/transcribe validates audio upload inputs and unconfigured state', async () => {
  const noFileRes = await fetch(`${baseUrl}/api/stt/transcribe`, {
    method: 'POST',
    body: new FormData(),
  });
  const noFileBody = await noFileRes.json();
  assert.equal(noFileRes.status, 400);
  assert.equal(noFileBody.error.code, 'MISSING_AUDIO_FILE');

  const emptyForm = new FormData();
  emptyForm.append('audio', new Blob([], { type: 'audio/wav' }), 'empty.wav');
  const emptyRes = await fetch(`${baseUrl}/api/stt/transcribe`, {
    method: 'POST',
    body: emptyForm,
  });
  const emptyBody = await emptyRes.json();
  assert.equal(emptyRes.status, 400);
  assert.equal(emptyBody.error.code, 'EMPTY_AUDIO_FILE');

  const badTypeForm = new FormData();
  badTypeForm.append('audio', new Blob(['hello'], { type: 'text/plain' }), 'notes.txt');
  const badTypeRes = await fetch(`${baseUrl}/api/stt/transcribe`, {
    method: 'POST',
    body: badTypeForm,
  });
  const badTypeBody = await badTypeRes.json();
  assert.equal(badTypeRes.status, 400);
  assert.equal(badTypeBody.error.code, 'UNSUPPORTED_AUDIO_FORMAT');

  const badLangForm = new FormData();
  badLangForm.append(
    'audio',
    new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'audio/wav' }),
    'clip.wav'
  );
  badLangForm.append('language', 'not valid!');
  const badLangRes = await fetch(`${baseUrl}/api/stt/transcribe`, {
    method: 'POST',
    body: badLangForm,
  });
  const badLangBody = await badLangRes.json();
  assert.equal(badLangRes.status, 400);
  assert.equal(badLangBody.error.code, 'VALIDATION_ERROR');

  const prevProvider = process.env.STT_PROVIDER;
  const prevKey = process.env.STT_API_KEY;
  process.env.STT_PROVIDER = '';
  process.env.STT_API_KEY = '';
  try {
    const validForm = new FormData();
    validForm.append(
      'audio',
      new Blob([new Uint8Array([82, 73, 70, 70])], { type: 'audio/wav' }),
      'sample.wav'
    );
    validForm.append('language', 'kn-IN');
    const unconfRes = await fetch(`${baseUrl}/api/stt/transcribe`, {
      method: 'POST',
      body: validForm,
    });
    const unconfBody = await unconfRes.json();
    assert.equal(unconfRes.status, 503);
    assert.equal(unconfBody.error.code, 'STT_NOT_CONFIGURED');
  } finally {
    if (prevProvider === undefined) delete process.env.STT_PROVIDER;
    else process.env.STT_PROVIDER = prevProvider;
    if (prevKey === undefined) delete process.env.STT_API_KEY;
    else process.env.STT_API_KEY = prevKey;
  }
});

test('POST /api/stt/transcribe forwards audio to configured provider and normalizes language', async () => {
  assert.equal(normalizeSttLanguage('kn-IN'), 'kn');
  assert.equal(normalizeSttLanguage('hi-IN'), 'hi');
  assert.equal(normalizeSttLanguage('auto'), '');

  const prevProvider = process.env.STT_PROVIDER;
  const prevKey = process.env.STT_API_KEY;
  const originalFetch = globalThis.fetch;

  process.env.STT_PROVIDER = 'groq';
  process.env.STT_API_KEY = 'test-groq-key';

  globalThis.fetch = async (url, init) => {
    const target = String(url);
    if (target.startsWith('https://api.groq.com/')) {
      assert.equal(init.headers.Authorization, 'Bearer test-groq-key');
      return new Response(JSON.stringify({ text: 'ನಮಸ್ಕಾರ ವಾಯ್ಸ್‌ಬ್ರಿಡ್ಜ್' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return originalFetch(url, init);
  };

  try {
    const form = new FormData();
    form.append(
      'audio',
      new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'audio/webm' }),
      'speech.webm'
    );
    form.append('language', 'kn-IN');

    const res = await originalFetch(`${baseUrl}/api/stt/transcribe`, {
      method: 'POST',
      body: form,
    });
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.text, 'ನಮಸ್ಕಾರ ವಾಯ್ಸ್‌ಬ್ರಿಡ್ಜ್');
    assert.equal(body.data.language, 'kn');
    assert.equal(body.data.provider, 'groq');
  } finally {
    globalThis.fetch = originalFetch;
    if (prevProvider === undefined) delete process.env.STT_PROVIDER;
    else process.env.STT_PROVIDER = prevProvider;
    if (prevKey === undefined) delete process.env.STT_API_KEY;
    else process.env.STT_API_KEY = prevKey;
  }
});
