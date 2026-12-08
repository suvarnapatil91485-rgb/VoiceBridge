import { Globe, HeartHandshake, Lock, Mic, Server, Sparkles, Volume2 } from 'lucide-react';

interface AboutViewProps {
  fontSizeClass: string;
}

export function AboutView({ fontSizeClass }: AboutViewProps) {
  return (
    <div className="space-y-6">
      <section className="hc-surface rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
          <HeartHandshake className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Social Impact & Mission</span>
        </div>

        <h1 className="mt-4 font-display text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">
          Bridging Everyday Communication Barriers
        </h1>

        <p className={`mt-3 leading-relaxed text-slate-600 dark:text-slate-300 hc-muted ${fontSizeClass}`}>
          Millions of people with hearing loss, deafness, speech impairments, or temporary vocal
          challenges face daily friction in classrooms, clinics, workplaces, and public services.
          VoiceBridge was built on a clear belief:{' '}
          <strong className="font-semibold text-slate-900 dark:text-white">
            Every Voice Matters. Every Word Connects.
          </strong>
        </p>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="hc-surface rounded-2xl border border-slate-100 bg-slate-50/80 p-5 dark:border-slate-800 dark:bg-slate-950/60">
            <Mic className="h-6 w-6 text-brand-600 dark:text-brand-400" aria-hidden="true" />
            <h2 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
              Accessible Listening
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 hc-muted">
              Large, high-contrast live captions help people who are deaf or hard of hearing follow
              spoken conversations in real time.
            </p>
          </div>

          <div className="hc-surface rounded-2xl border border-slate-100 bg-slate-50/80 p-5 dark:border-slate-800 dark:bg-slate-950/60">
            <Volume2 className="h-6 w-6 text-accent-600 dark:text-accent-400" aria-hidden="true" />
            <h2 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
              Assisted Speaking
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 hc-muted">
              Individuals who prefer typing or experience speech difficulties can type thoughts or
              tap quick phrases to speak clearly aloud.
            </p>
          </div>

          <div className="hc-surface rounded-2xl border border-slate-100 bg-slate-50/80 p-5 dark:border-slate-800 dark:bg-slate-950/60">
            <Lock className="h-6 w-6 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <h2 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
              Privacy-First Audio
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 hc-muted">
              Speech recognition and speech synthesis run directly in your browser using the Web
              Speech API. Raw microphone audio is never uploaded to our server.
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <div className="hc-surface rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <Globe className="h-5 w-5 text-brand-600 dark:text-brand-400" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Supported Languages & Browsers
            </h2>
          </div>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300 hc-muted">
            <li>
              <strong className="text-slate-900 dark:text-white">Languages:</strong> English (US,
              India, UK), Hindi (हिन्दी), Kannada (ಕನ್ನಡ), Tamil, Telugu, Malayalam (മലയാളം),
              Marathi, Bengali, Gujarati, Punjabi, Spanish, French, German, Italian, Portuguese,
              Arabic, Japanese, Korean, and Chinese (subject to browser/OS speech availability and
              translation provider support).
            </li>
            <li>
              <strong className="text-slate-900 dark:text-white">Recommended Browsers:</strong>{' '}
              Google Chrome and Microsoft Edge provide the fullest Web Speech API support for both
              SpeechRecognition and SpeechSynthesis.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-white">Inclusive UI:</strong> Keyboard
              focus indicators, ARIA live announcements, scalable typography, Light/Dark themes, and
              High Contrast mode.
            </li>
          </ul>
        </div>

        <div className="hc-surface rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <Server className="h-5 w-5 text-accent-600 dark:text-accent-400" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Full-Stack Architecture
            </h2>
          </div>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300 hc-muted">
            <li>
              <strong className="text-slate-900 dark:text-white">Frontend:</strong> React 18,
              TypeScript, Vite, Tailwind CSS, Lucide Icons, and Browser Web Speech API.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-white">Backend API:</strong> Node.js +
              Express REST API with input validation, CORS, Helmet security headers, and structured
              error handling.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-white">Database:</strong> Supabase
              PostgreSQL storing original and translated transcript text, languages, timestamps, and
              session metadata.
            </li>
          </ul>
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-accent-50 px-3 py-1.5 text-xs font-semibold text-accent-700 dark:bg-accent-950/70 dark:text-accent-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            No paid speech API keys required
          </div>
        </div>
      </section>
    </div>
  );
}
