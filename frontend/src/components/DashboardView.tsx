import {
  ArrowRight,
  CheckCircle2,
  Database,
  Globe,
  History,
  Mic,
  ShieldCheck,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { HealthResponse, NavTab } from '../types/voicebridge';

interface DashboardViewProps {
  onNavigate: (tab: NavTab) => void;
  sttSupported: boolean;
  ttsSupported: boolean;
  savedCount: number | null;
  health: HealthResponse | null;
  fontSizeClass: string;
}

export function DashboardView({
  onNavigate,
  sttSupported,
  ttsSupported,
  savedCount,
  health,
  fontSizeClass,
}: DashboardViewProps) {
  const dbConnected = Boolean(health?.database?.isConnected);

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="hc-surface relative overflow-hidden rounded-3xl border border-brand-200/70 bg-gradient-to-br from-brand-600 via-brand-700 to-accent-700 p-6 text-white shadow-xl shadow-brand-600/15 sm:p-9">
        <div className="absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/10 blur-2xl" aria-hidden="true" />
        <div className="absolute -bottom-16 left-1/3 h-48 w-48 rounded-full bg-accent-400/20 blur-2xl" aria-hidden="true" />

        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Accessibility Communication Platform</span>
          </div>

          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Every Voice Matters. Every Word Connects.
          </h1>

          <p className={`max-w-2xl text-brand-50/95 leading-relaxed ${fontSizeClass}`}>
            VoiceBridge empowers individuals with hearing or speech differences to converse
            effortlessly. Capture real-time captions right in your browser, speak typed thoughts
            aloud in natural voices, and manage saved conversation transcripts.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('stt')}
              className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-bold text-brand-700 shadow-md transition hover:bg-brand-50"
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
              Start Live Captions
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('tts')}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              Speak Typed Text
            </button>
          </div>
        </div>
      </section>

      {/* Live System Status Strip */}
      <section aria-label="Platform capabilities" className="grid gap-4 sm:grid-cols-3">
        <div className="hc-surface rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 hc-muted">
              Speech-to-Text Engine
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                sttSupported
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
              }`}
            >
              {sttSupported ? 'Browser Ready' : 'Limited Browser'}
            </span>
          </div>
          <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
            Web Speech Recognition API
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 hc-muted">
            Audio stays in-browser — zero recordings uploaded.
          </p>
        </div>

        <div className="hc-surface rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 hc-muted">
              Text-to-Speech Engine
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                ttsSupported
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
              }`}
            >
              {ttsSupported ? 'Browser Ready' : 'Unavailable'}
            </span>
          </div>
          <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
            Native System Voices
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 hc-muted">
            Supports English, Hindi, Kannada & available OS voices.
          </p>
        </div>

        <div className="hc-surface rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 hc-muted">
              Saved Transcripts
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                dbConnected
                  ? 'bg-brand-100 text-brand-800 dark:bg-brand-950 dark:text-brand-300'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {dbConnected ? 'Supabase Synced' : 'Offline Mode'}
            </span>
          </div>
          <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
            {savedCount !== null ? `${savedCount} saved session${savedCount === 1 ? '' : 's'}` : 'Connect backend to sync'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 hc-muted">
            Store, search, edit, and export transcripts anytime.
          </p>
        </div>
      </section>

      {/* Main Tool Cards */}
      <section aria-label="VoiceBridge tools" className="grid gap-5 md:grid-cols-3">
        <button
          type="button"
          onClick={() => onNavigate('stt')}
          className="hc-surface group flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-brand-700"
        >
          <div>
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
              <Mic className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Speech-to-Text Studio
            </h2>
            <p className={`mt-2 text-slate-600 dark:text-slate-300 hc-muted ${fontSizeClass}`}>
              Turn spoken conversations into clear, editable, real-time captions with live waveform
              feedback and multi-language support.
            </p>
          </div>
          <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 group-hover:gap-2.5 dark:text-brand-400">
            Open Speech-to-Text <ArrowRight className="h-4 w-4 transition-all" aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('tts')}
          className="hc-surface group flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-accent-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-accent-700"
        >
          <div>
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-100 text-accent-700 dark:bg-accent-950/80 dark:text-accent-300">
              <Volume2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Text-to-Speech Voice
            </h2>
            <p className={`mt-2 text-slate-600 dark:text-slate-300 hc-muted ${fontSizeClass}`}>
              Type any message or tap quick phrases to speak aloud using natural system voices with
              play, pause, resume, and speed controls.
            </p>
          </div>
          <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-accent-600 group-hover:gap-2.5 dark:text-accent-400">
            Open Text-to-Speech <ArrowRight className="h-4 w-4 transition-all" aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="hc-surface group flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-brand-700"
        >
          <div>
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <History className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Transcript History
            </h2>
            <p className={`mt-2 text-slate-600 dark:text-slate-300 hc-muted ${fontSizeClass}`}>
              Browse, search, edit, export, or delete saved transcripts persisted in Supabase
              PostgreSQL via the VoiceBridge REST API.
            </p>
          </div>
          <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 group-hover:gap-2.5 dark:text-brand-400">
            View Saved History <ArrowRight className="h-4 w-4 transition-all" aria-hidden="true" />
          </span>
        </button>
      </section>

      {/* First-Time User Quick-Start Guide */}
      <section
        aria-labelledby="quickstart-heading"
        className="hc-surface rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 id="quickstart-heading" className="font-display text-xl font-bold text-slate-900 dark:text-white">
              First-Time User Guide
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 hc-muted">
              Four simple steps to start communicating with VoiceBridge.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('about')}
            className="self-start rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Learn About Social Impact
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: '01',
              title: 'Choose Display Comfort',
              desc: 'Use the top accessibility toolbar to adjust text size (A / A+ / A++), Light/Dark theme, or High Contrast mode.',
              icon: CheckCircle2,
            },
            {
              step: '02',
              title: 'Select Language',
              desc: 'Pick English, Hindi, Kannada, or another browser-supported speech language before starting.',
              icon: Globe,
            },
            {
              step: '03',
              title: 'Speak or Type',
              desc: 'Click Start Microphone to transcribe speech live, or type in Text-to-Speech to speak aloud.',
              icon: ShieldCheck,
            },
            {
              step: '04',
              title: 'Save or Export',
              desc: 'Copy to clipboard, download as a .txt file, or save sessions directly to your Supabase history.',
              icon: Database,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="hc-surface rounded-2xl border border-slate-100 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-bold text-brand-600 dark:text-brand-400">
                    STEP {item.step}
                  </span>
                  <Icon className="h-4 w-4 text-accent-600 dark:text-accent-400" aria-hidden="true" />
                </div>
                <h3 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400 hc-muted">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
