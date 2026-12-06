# VoiceBridge — Accessibility Speech-to-Text & Text-to-Speech Assistant

> **Every Voice Matters. Every Word Connects.**

VoiceBridge is a full-stack, accessibility-first communication assistant designed to help individuals with hearing or speech difficulties communicate effortlessly. It turns spoken words into live, readable captions in real time, converts typed text into natural spoken audio using browser-native voices, and persists conversation transcripts in MongoDB through a Node.js + Express REST API.

---

## Problem Statement

People who are deaf, hard of hearing, mute, or experiencing temporary speech challenges often encounter barriers in everyday conversations—at clinics, classrooms, workplaces, and customer counters. Existing tools are frequently fragmented, cluttered, expensive, or require uploading private audio to third-party servers.

## Solution

VoiceBridge unifies two-way accessible communication into one clean, responsive dashboard:

- **Privacy-First Speech Processing:** Both Speech-to-Text (`SpeechRecognition` / `webkitSpeechRecognition`) and Text-to-Speech (`window.speechSynthesis`) execute directly inside the browser with zero paid API keys and zero audio uploads.
- **Persistent Transcript History:** Users can save, search, filter, edit, export (`.txt`), and delete conversation sessions stored in MongoDB via a validated Node.js + Express backend.
- **Built-In Accessibility Controls:** Instant Light/Dark themes, High Contrast mode, adjustable font sizes (`A`, `A+`, `A++`), keyboard navigation, ARIA live announcements, and `Alt + M` microphone shortcut.

---

## Features

### 1. Multilingual Speech-to-Text & Translation
- Select separate **Spoken / Input Language** and **Output Text Language** (including **English**, **Hindi**, **Kannada**, **Tamil**, **Telugu**, **Malayalam**, **Marathi**, Bengali, Gujarati, Punjabi, Spanish, French, German, Italian, Portuguese, Arabic, Japanese, Korean, and Chinese).
- Start and stop microphone controls (permission requested only when clicking Start).
- Real-time interim and finalized transcription in a large, editable textarea.
- Automatic or manual translation via the backend `/api/translate` service whenever the output language differs from the spoken language.
- Side-by-side display of both **Original Transcription** and **Translated Output**, with Copy, `.txt` download (individual or bilingual), and Speak Aloud actions for both versions.
- Live pulsing microphone animation, real-time audio waveform visualizer, and clear error handling for unsupported browsers, mic permissions, or unavailable translation services.

### 2. Text-to-Speech Studio
- Convert typed messages into spoken audio using `window.speechSynthesis`.
- **Play**, **Pause / Resume**, and **Stop** controls.
- Voice & language selection populated from available OS/browser system voices.
- Adjustable speaking speed (`0.6x` – `1.6x`) and pitch (`0.7` – `1.5`).
- One-tap **Quick Phrases** for rapid everyday communication.

### 3. Transcript Management & History
- Live word and character counters.
- Copy to clipboard, clear text, or download any transcript as a `.txt` file.
- Save transcripts with language, timestamp, and session metadata (`sessionId`, `sessionTitle`, `source`, `durationSeconds`, `userAgent`) to MongoDB.
- Dedicated **History** page to search, filter by language, edit, speak aloud, download, or delete saved transcripts.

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
- **MongoDB** + **Mongoose**
- **Helmet**, **CORS**, and **dotenv**
- Built-in `node:test` API test suite

---

## Project Structure

```text
.
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js                 # MongoDB connection & status helper
│   │   ├── controllers/
│   │   │   └── transcriptController.js
│   │   ├── middleware/
│   │   │   ├── errorHandler.js       # Central error, 404, and DB readiness handlers
│   │   │   └── validateTranscript.js # Input & ObjectId validation
│   │   ├── models/
│   │   │   └── Transcript.js         # Mongoose schema (text, language, timestamps, session)
│   │   ├── routes/
│   │   │   └── transcriptRoutes.js
│   │   ├── app.js                    # Express app factory
│   │   └── server.js                 # Server bootstrap & graceful shutdown
│   ├── tests/
│   │   └── transcripts.test.js
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/               # Dashboard, STT, TTS, History, About, Sidebar, Toolbar
│   │   ├── constants/
│   │   ├── hooks/                    # useSpeechRecognition, useSpeechSynthesis
│   │   ├── types/
│   │   ├── utils/                    # REST API client, session & export helpers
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

## Setup Instructions

### Prerequisites
- **Node.js** v18+ (tested with Node.js v24)
- **MongoDB** (either a local MongoDB Community Server on `mongodb://127.0.0.1:27017` or a free **MongoDB Atlas** cluster URI)

### 1. Configure & Start the Backend

```bash
cd backend
npm install
```

Create a `.env` file in `backend/` (you can copy `.env.example`):

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/voicebridge
CORS_ORIGIN=http://localhost:5173

# Translation API configuration (Backend-only; never expose keys to the browser)
# Supported providers: google | azure | libretranslate | mymemory
TRANSLATION_PROVIDER=mymemory
TRANSLATION_API_KEY=
TRANSLATION_API_URL=
TRANSLATION_API_REGION=
TRANSLATION_EMAIL=
```

> If you are using **MongoDB Atlas**, replace `MONGODB_URI` with your `mongodb+srv://...` connection string. For production translation with Google Cloud Translation or Azure Translator, set `TRANSLATION_PROVIDER` to `google` or `azure` and supply `TRANSLATION_API_KEY` (and `TRANSLATION_API_REGION` for Azure).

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

### 2. Configure & Start the Frontend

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
| `GET` | `/api/health` | Returns backend, MongoDB, and translation provider status |
| `GET` | `/api/translate/status` | Reports configured translation provider status |
| `POST` | `/api/translate` | Translates `text` from `sourceLanguage` to `targetLanguage` via configured backend provider |
| `GET` | `/api/transcripts` | Lists saved transcripts (supports `?search=`, `?language=`, `?page=`, `?limit=`) |
| `GET` | `/api/transcripts/:id` | Retrieves a single transcript by MongoDB ObjectId |
| `POST` | `/api/transcripts` | Saves a new transcript (`text`, `language`, `languageLabel`, `recordedAt`, `session`) |
| `PUT` / `PATCH` | `/api/transcripts/:id` | Updates transcript `text`, `language`, `languageLabel`, or `sessionTitle` |
| `DELETE` | `/api/transcripts/:id` | Deletes a saved transcript |

---

## Browser Compatibility

| Browser | Speech-to-Text (`SpeechRecognition`) | Text-to-Speech (`speechSynthesis`) |
| --- | --- | --- |
| Google Chrome (Desktop / Android) | Full support | Full support |
| Microsoft Edge | Full support | Full support |
| Apple Safari | Supported (`webkitSpeechRecognition`) | Full support |
| Mozilla Firefox | Limited / Disabled by default | Full support |

*Note: Language availability (such as Hindi `hi-IN` and Kannada `kn-IN`) depends on the browser's speech service and the voices installed on your operating system.*

---

## Screenshots

- `[Dashboard Screenshot Placeholder]` — Overview cards, system status, and quick-start guide
- `[Speech-to-Text Studio Screenshot Placeholder]` — Live captions, pulsing mic, waveform visualizer, and transcript export
- `[Text-to-Speech Studio Screenshot Placeholder]` — Voice selector, rate/pitch controls, and quick phrases
- `[History Page Screenshot Placeholder]` — Searchable MongoDB transcript archive with inline editing

---

## GitHub & Vercel Deployment

### Push to GitHub

```bash
git init
git add .
git commit -m "Build full-stack VoiceBridge accessibility assistant"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

### Deploy Frontend to Vercel

1. Install the Vercel CLI (or connect your GitHub repository in the Vercel dashboard):
   ```bash
   npm install -g vercel
   ```
2. Deploy the `frontend` directory:
   ```bash
   cd frontend
   vercel --prod
   ```
3. In your Vercel project settings, set **Root Directory** to `frontend` and configure the environment variable:
   - `VITE_API_BASE_URL` = your deployed Express backend URL (e.g., `https://your-voicebridge-api.onrender.com`), and set `CORS_ORIGIN` on the backend to your Vercel domain.
