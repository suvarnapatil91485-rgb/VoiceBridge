import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { connectDatabase } from '../src/config/db.js';
import { Transcript } from '../src/models/Transcript.js';

let server;
let baseUrl = '';
let dbAvailable = false;

test.before(async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/voicebridge_test';
  try {
    await connectDatabase(uri);
    dbAvailable = mongoose.connection.readyState === 1;
  } catch {
    dbAvailable = false;
  }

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
    await Transcript.deleteMany({ 'session.sessionId': /^test-session-/ });
    await mongoose.connection.close();
  }
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('GET /api/health returns structured service and database status', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  const body = await res.json();

  assert.equal(body.service, 'voicebridge-backend');
  assert.equal(typeof body.database.status, 'string');
  assert.equal(body.database.isConnected, dbAvailable);
  assert.equal(res.status, dbAvailable ? 200 : 503);
});

test('Unknown routes return 404 JSON error', async () => {
  const res = await fetch(`${baseUrl}/api/does-not-exist`);
  const body = await res.json();

  assert.equal(res.status, 404);
  assert.equal(body.success, false);
  assert.equal(body.error.code, 'ROUTE_NOT_FOUND');
});

test('CRUD and validation against live MongoDB when connected', async (t) => {
  if (!dbAvailable) {
    const res = await fetch(`${baseUrl}/api/transcripts`);
    const body = await res.json();
    assert.equal(res.status, 503);
    assert.equal(body.error.code, 'DATABASE_UNAVAILABLE');
    t.skip('MongoDB server is not reachable at MONGODB_URI; verified 503 error handling.');
    return;
  }

  // 1. Input validation: empty text
  const invalidRes = await fetch(`${baseUrl}/api/transcripts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: '   ', language: 'en-US' }),
  });
  assert.equal(invalidRes.status, 400);

  // 2. Input validation: invalid ObjectId
  const badIdRes = await fetch(`${baseUrl}/api/transcripts/not-an-object-id`);
  assert.equal(badIdRes.status, 400);

  // 3. Create transcript
  const createRes = await fetch(`${baseUrl}/api/transcripts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: 'Hello from VoiceBridge automated test.',
      language: 'en-US',
      languageLabel: 'English (United States)',
      session: {
        sessionId: 'test-session-001',
        sessionTitle: 'Automated Test Session',
        source: 'speech-to-text',
        durationSeconds: 12,
      },
    }),
  });
  const createdBody = await createRes.json();
  assert.equal(createRes.status, 201);
  assert.equal(createdBody.success, true);
  assert.equal(createdBody.data.wordCount, 5);
  const createdId = createdBody.data._id;

  // 4. List transcripts
  const listRes = await fetch(`${baseUrl}/api/transcripts?search=VoiceBridge`);
  const listBody = await listRes.json();
  assert.equal(listRes.status, 200);
  assert.ok(listBody.data.some((item) => item._id === createdId));

  // 5. Get by ID
  const getRes = await fetch(`${baseUrl}/api/transcripts/${createdId}`);
  const getBody = await getRes.json();
  assert.equal(getRes.status, 200);
  assert.equal(getBody.data._id, createdId);

  // 6. Update transcript
  const updateRes = await fetch(`${baseUrl}/api/transcripts/${createdId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: 'Updated transcript text for VoiceBridge.',
      sessionTitle: 'Updated Test Session',
    }),
  });
  const updateBody = await updateRes.json();
  assert.equal(updateRes.status, 200);
  assert.equal(updateBody.data.text, 'Updated transcript text for VoiceBridge.');
  assert.equal(updateBody.data.session.sessionTitle, 'Updated Test Session');

  // 7. Delete transcript
  const deleteRes = await fetch(`${baseUrl}/api/transcripts/${createdId}`, {
    method: 'DELETE',
  });
  assert.equal(deleteRes.status, 200);

  // 8. Verify 404 after delete
  const afterDeleteRes = await fetch(`${baseUrl}/api/transcripts/${createdId}`);
  assert.equal(afterDeleteRes.status, 404);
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
