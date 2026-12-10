# VoiceBridge — Accessibility Speech-to-Text & Text-to-Speech Assistant

> **Every Voice Matters. Every Word Connects.**

VoiceBridge is a full-stack, accessibility-first communication assistant designed to help individuals with hearing or speech differences communicate effortlessly. It turns spoken words into live, readable, and translatable captions in real time, converts typed text into natural spoken audio using browser-native voices, and persists conversation transcripts in **Supabase PostgreSQL** through a **Node.js + Express** REST API.

---

## Problem Statement

People who are deaf, hard of hearing, mute, or experiencing temporary speech challenges often encounter barriers in everyday conversations—at clinics, classrooms, workplaces, and customer counters. Existing tools are frequently fragmented, cluttered, expensive, or require uploading private audio to third-party servers.

## Solution

VoiceBridge unifies two-way accessible communication into one clean, responsive dashboard:

- **Privacy-First Speech Processing:** Both Speech-to-Text (`SpeechRecognition` / `webkitSpeechRecognition`) and Text-to-Speech (`window.speechSynthesis`) execute directly inside the browser with zero audio uploads to the VoiceBridge server.
- **Real Multilingual Translation:** Backend `/api/translate` integrates with real translation providers (`mymemory` free tier by default, or `google`, `azure`, and `libretranslate` via environment variables).
- **Persistent Transcript History:** Users can save, search, filter, edit, export (`.txt`), and delete conversation sessions stored in **Supabase PostgreSQL** via a validated Node.js + Express backend.
- **Built-In Accessibility Controls:** Instant Light/Dark themes, High Contrast mode, adjustable font sizes (`A`, `A+`, `A++`), keyboard navigation, ARIA live announcements, and `Alt + M` microphone shortcut.

---

## Features

### 1. Multilingual Speech-to-Text, Cloud Fallback & Audio Upload
- Select separate **Spoken / Input Language** and **Desired Output Text Language** (including **English**, **Hindi**, **Kannada**, **Tamil**, **Telugu**, **Malayalam**, **Marathi**, Bengali, Gujarati, Punjabi, Spanish, French, German, Italian, Portuguese, Arabic, Japanese, Korean, and Chinese).
- **Live Browser Speech (Web Speech API):** Start and stop microphone controls with real-time interim and finalized transcription, Android-compatible single-utterance restart handling, and zero `getUserMedia` mic-lock contention.
- **Cloud Mic Fallback (`MediaRecorder` → `/api/stt/transcribe`):** Switchable fallback when browser Web Speech is unsupported or reports a network error.
- **Upload Recorded Audio → Text:** Drag-and-drop or upload pre-recorded `.mp3`, `.wav`, `.m4a`, `.ogg`, `.webm`, `.flac`, or `.mp4` files (up to 25 MB), preview audio in-browser, and transcribe directly into the editable transcript panel.
- Automatic or manual translation via `/api/translate` whenever the output language differs from the spoken language.
- Side-by-side display of both **Original Transcription** and **Translated Output**, with Copy, `.txt` download (individual or bilingual), and Speak Aloud actions for both versions.

### 2. Text-to-Speech Studio
- Convert typed messages into spoken audio using `window.speechSynthesis`.
- **Speak**, **Pause / Resume**, and **Stop** controls.
- Voice & language selection populated from available OS/browser system voices (with graceful fallback when voices are unavailable).
- Adjustable speaking speed (`0.6x` – `1.6x`) and pitch (`0.7` – `1.5`).
- One-tap **Quick Phrases** for rapid everyday communication.

### 3. Transcript Management & History
- Live word and character counters.
- Copy to clipboard, clear text, or download any transcript as a `.txt` file.
- Save transcripts with original text, translated text, input/output languages, timestamps, and session metadata (`session_id`, `session_title`, `source`, `duration_seconds`, `user_agent`) to Supabase PostgreSQL.
- Dedicated **History** page to search, filter by language, edit, speak aloud, download, or delete saved transcripts (with confirmation).

### 4. Accessibility & UX
- Responsive sidebar navigation on desktop and slide-out drawer navigation on mobile/tablet.
- Light/Dark mode, High Contrast mode, and scalable typography (`Normal`, `Large`, `Extra Large`).
- First-time user guide, accessible toast notifications, and About & Social Impact view.

---

## Technology Stack

### Frontend (`/frontend`)
- **React 18** + **TypeScript** + **Vite**
- **Tailwind CSS**
- **Lucide React** icons
- **Browser Web Speech API** (`SpeechRecognition` / `webkitSpeechRecognition` and `window.speechSynthesis`)

### Backend (`/backend`)
- **Node.js** + **Express**
- **Supabase PostgreSQL** via `@supabase/supabase-js`
- **Helmet**, **CORS**, and **dotenv**
- Built-in `node:test` API test suite

---

## Project Structure

```text
.
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── supabase.js             # Supabase client & live DB health helper
│   │   ├── controllers/
│   │   │   └── transcriptController.js # CRUD handlers for transcripts table
│   │   ├── middleware/
│   │   │   ├── errorHandler.js         # Central error, 404, and DB readiness handlers
│   │   │   ├── validateTranscript.js   # UUID & transcript payload validation
│   │   │   └── validateTranslate.js    # Translation request validation
│   │   ├── routes/
│   │   │   ├── transcriptRoutes.js
│   │   │   └── translateRoutes.js
│   │   ├── services/
│   │   │   └── translationService.js   # MyMemory / Google / Azure / LibreTranslate
│   │   ├── app.js                      # Express app factory
│   │   └── server.js                   # Server bootstrap & graceful shutdown
│   ├── supabase/
│   │   └── schema.sql                  # Non-destructive PostgreSQL schema script
│   ├── tests/
│   │   └── transcripts.test.js         # node:test integration & unit test suite
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/                 # Dashboard, STT, TTS, History, About, Sidebar, Toolbar
│   │   ├── constants/
│   │   ├── hooks/                      # useSpeechRecognition, useSpeechSynthesis
│   │   ├── types/
│   │   ├── utils/                      # REST API client, session & export helpers
│   │   ├── App.tsx
│   │   ├── index.css
│   │   └── main.tsx
│   ├── .env.example
│   ├── index.html
│   ├── tailwind.config.js
│   ├── vite.config.ts
│   └── package.json
└── README.md
```

---

## Local Setup Instructions

### Prerequisites
- **Node.js** v18+ (tested with Node.js v24)
- A **Supabase** project (free tier works)

### 1. Create the Supabase Table
1. Open your Supabase project dashboard and go to **SQL Editor**.
2. Paste and run the contents of [`backend/supabase/schema.sql`](backend/supabase/schema.sql).
   - The script uses `CREATE TABLE IF NOT EXISTS` and `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` so it safely initializes a new table or upgrades an existing `transcripts` table without deleting data.
3. From **Project Settings → API** (or **Data API / API Keys**), copy:
   - **Project URL** → `SUPABASE_URL`
   - **Service Role Secret Key** (`service_role`) → `SUPABASE_SERVICE_ROLE_KEY` (keep this strictly on the backend!)

### 2. Configure & Start the Backend

```bash
cd backend
npm install
```

Create `backend/.env` from `backend/.env.example`:

```env
PORT=5000
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
CORS_ORIGIN=http://localhost:5173

# Translation API configuration (Backend-only; never expose keys to the browser)
# Supported providers: google | google-web | azure | libretranslate | mymemory
TRANSLATION_PROVIDER=mymemory
TRANSLATION_API_KEY=
TRANSLATION_API_URL=
TRANSLATION_API_REGION=
TRANSLATION_EMAIL=

# Speech-to-Text backend configuration (Backend-only; powers Audio File Upload & Cloud Mic Fallback)
# Supported providers: groq | openai | deepgram | huggingface
STT_PROVIDER=groq
STT_API_KEY=
STT_MODEL=
STT_API_URL=
```

#### Backend Speech-to-Text Provider Options (Audio Upload & Cloud Mic Fallback)
- **`groq` (Recommended free tier):** Uses Groq's OpenAI-compatible Whisper endpoint (`whisper-large-v3-turbo`). Supports English, Hindi, Kannada, Tamil, Telugu, Malayalam, Marathi, and 90+ languages. Set `STT_PROVIDER=groq` and `STT_API_KEY=<your-groq-api-key>`.
- **`openai`:** Uses OpenAI Audio Transcriptions (`whisper-1`). Set `STT_PROVIDER=openai` and `STT_API_KEY=<your-openai-key>`.
- **`deepgram`:** Uses Deepgram Nova-2 REST API. Set `STT_PROVIDER=deepgram` and `STT_API_KEY=<your-deepgram-key>`.
- **`huggingface`:** Uses Hugging Face Whisper inference API. Set `STT_PROVIDER=huggingface` and `STT_API_KEY=<your-hf-token>`.

#### Translation Provider Options & Limits
- **`mymemory` (default, no API key required):** Uses MyMemory's documented REST API (`https://api.mymemory.translated.net/get`). Free tier allows ~5,000 characters/day anonymously, or ~50,000 characters/day if you set `TRANSLATION_EMAIL` to a valid contact email. Each request is chunked under 450 UTF-8 bytes automatically.
- **`google`:** Google Cloud Translation v2 (`https://translation.googleapis.com/language/translate/v2`). Requires `TRANSLATION_API_KEY`.
- **`azure`:** Microsoft Azure Translator v3 (`https://api.cognitive.microsofttranslator.com/translate`). Requires `TRANSLATION_API_KEY` and `TRANSLATION_API_REGION`.
- **`libretranslate`:** Self-hosted or hosted LibreTranslate endpoint. Requires `TRANSLATION_API_URL` (and `TRANSLATION_API_KEY` if your instance requires one).

Start the backend server:

```bash
npm run dev
# or for production:
npm start
```

Verify the health endpoint:

```bash
curl http://localhost:5000/api/health
```

Run backend tests:

```bash
npm test
```

### 3. Configure & Start the Frontend

Open a second terminal:

```bash
cd frontend
npm install
```

Optional: create `frontend/.env` from `frontend/.env.example` (leave `VITE_API_BASE_URL` empty in local development to use the Vite dev proxy `/api -> http://localhost:5000`):

```env
VITE_API_BASE_URL=
```

Start the frontend development server:

```bash
npm run dev
```

Open `http://localhost:5173` in **Google Chrome** or **Microsoft Edge**.

Build the frontend for production:

```bash
npm run build
```

---

## REST API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/` | Basic service status and health endpoint pointer |
| `GET` | `/api/health` | Returns backend, Supabase PostgreSQL, translation, and STT provider status |
| `GET` | `/api/stt/status` | Reports configured backend Speech-to-Text provider status |
| `POST` | `/api/stt/transcribe` | Transcribes an uploaded audio file (`multipart/form-data` field `audio`, max 25 MB) |
| `GET` | `/api/translate/status` | Reports configured translation provider status |
| `POST` | `/api/translate` | Translates `text` from `sourceLanguage` to `targetLanguage` via configured backend provider |
| `GET` | `/api/transcripts` | Lists saved transcripts (supports `?search=`, `?language=`, `?page=`, `?limit=`) |
| `GET` | `/api/transcripts/:id` | Retrieves a single transcript by UUID |
| `POST` | `/api/transcripts` | Saves a new transcript (`original_text`, `translated_text`, `input_language`, `output_language`, `session_id`, `session_title`, `source`, `duration_seconds`, `user_agent`) |
| `PUT` / `PATCH` | `/api/transcripts/:id` | Updates transcript fields (`original_text`, `translated_text`, `input_language`, `output_language`, `session_title`, `source`, `duration_seconds`) |
| `DELETE` | `/api/transcripts/:id` | Deletes a saved transcript by UUID |

---

## Security & Privacy Notes

- **Backend-Only Secrets:** `SUPABASE_SERVICE_ROLE_KEY` and `TRANSLATION_API_KEY` are read exclusively on the Express backend and are never exposed to the browser or prefixed with `VITE_`.
- **`.gitignore`:** `.env`, `.env.local`, and `.env.*.local` are excluded from Git.
- **Row Level Security (RLS) & Auth Limitation:** `public.transcripts` has RLS enabled (`ALTER TABLE public.transcripts ENABLE ROW LEVEL SECURITY;`), which blocks direct unauthenticated `anon` access from Supabase PostgREST. However, because VoiceBridge currently has no user login/authentication flow, the Express backend uses `SUPABASE_SERVICE_ROLE_KEY` (which bypasses RLS) to manage a shared transcript history table. Before scaling to multi-user public production, add user authentication (e.g., Supabase Auth JWT verification on the backend or per-user `user_id` RLS policies) and API rate limiting.

---

## Browser Compatibility

| Browser | Speech-to-Text (`SpeechRecognition`) | Text-to-Speech (`speechSynthesis`) |
| --- | --- | --- |
| Google Chrome (Desktop / Android) | Full support | Full support |
| Microsoft Edge | Full support | Full support |
| Apple Safari | Supported (`webkitSpeechRecognition`) | Full support |
| Mozilla Firefox | Not supported by default (shows manual-input fallback) | Full support |

*Note: Language availability (such as Hindi `hi-IN`, Kannada `kn-IN`, Tamil `ta-IN`, Telugu `te-IN`, Malayalam `ml-IN`, and Marathi `mr-IN`) depends on the browser's speech engine and the voices installed on your operating system.*

---

## Deployment Guide (Supabase + Render + Vercel)

### Step 1 — Database (Supabase)
1. Ensure [`backend/supabase/schema.sql`](backend/supabase/schema.sql) has been executed in your Supabase SQL Editor.
2. Keep your `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` ready for Render.

### Step 2 — Backend (Render Web Service)
1. Create a new **Web Service** on Render connected to this GitHub repository.
2. Configure build & start settings:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
3. Set Environment Variables on Render:
   - `NODE_ENV=production`
   - `PORT=5000` (or leave Render's injected `PORT`)
   - `SUPABASE_URL=https://your-project-ref.supabase.co`
   - `SUPABASE_SERVICE_ROLE_KEY=your-service-role-key`
   - `CORS_ORIGIN=https://your-frontend.vercel.app` (set after deploying Vercel, or comma-separated for multiple domains)
   - `TRANSLATION_PROVIDER=mymemory` (or `google` / `azure` / `libretranslate`)
   - `TRANSLATION_EMAIL=your-email@example.com` (recommended for MyMemory higher free quota)
   - `TRANSLATION_API_KEY=` (required for `google` or `azure`)
   - `TRANSLATION_API_REGION=` (required for `azure`)
   - `TRANSLATION_API_URL=` (required for `libretranslate`)

### Step 3 — Frontend (Vercel)
1. Import the GitHub repository in Vercel.
2. Configure project settings:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Set Environment Variable on Vercel:
   - `VITE_API_BASE_URL=https://your-voicebridge-api.onrender.com` (no trailing slash)
4. Deploy and copy your live Vercel URL, then set `CORS_ORIGIN` on Render to that exact Vercel origin (`https://your-app.vercel.app`).
