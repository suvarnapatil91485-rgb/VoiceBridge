import {
  AudioWaveform,
  Database,
  History,
  Info,
  LayoutDashboard,
  Menu,
  Mic,
  Volume2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { HealthResponse, NavTab } from '../types/voicebridge';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  health: HealthResponse | null;
  healthError: string | null;
  isListening: boolean;
}

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  subtitle: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'dashboard', label: 'Dashboard', subtitle: 'Overview & tools', icon: LayoutDashboard },
  { id: 'stt', label: 'Speech-to-Text', subtitle: 'Live captions', icon: Mic },
  { id: 'tts', label: 'Text-to-Speech', subtitle: 'Voice output', icon: Volume2 },
  { id: 'history', label: 'History', subtitle: 'Saved transcripts', icon: History },
  { id: 'about', label: 'About & Impact', subtitle: 'Mission & guide', icon: Info },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  health,
  healthError,
  isListening,
}: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const dbConnected = Boolean(health?.database?.isConnected);

  const handleNavClick = (tab: NavTab) => {
    onSelectTab(tab);
    setMobileOpen(false);
  };

  const renderStatusCard = () => (
    <div className="hc-surface rounded-2xl border border-slate-200/90 bg-slate-50/90 p-3.5 dark:border-slate-800 dark:bg-slate-900/90">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
          <Database className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" aria-hidden="true" />
          Backend & Supabase
        </span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
            dbConnected
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
              : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              dbConnected ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          {dbConnected ? 'Connected' : health ? 'DB Offline' : 'API Offline'}
        </span>
      </div>
      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 hc-muted">
        {dbConnected
          ? 'Speech runs locally in your browser. Transcripts sync to Supabase PostgreSQL.'
          : healthError || 'Speech tools work offline in-browser. Start backend + Supabase to sync history.'}
      </p>
    </div>
  );

  return (
    <>
      {/* Mobile Top Bar */}
      <header className="hc-surface sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95 lg:hidden">
        <button
          type="button"
          onClick={() => handleNavClick('dashboard')}
          className="flex items-center gap-2.5 text-left"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-accent-600 text-white shadow-sm">
            <AudioWaveform className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <span className="block font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
              VoiceBridge
            </span>
            <span className="block text-[11px] text-slate-500 dark:text-slate-400 hc-muted">
              Every Voice Matters
            </span>
          </div>
        </button>

        <div className="flex items-center gap-2">
          {isListening && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
              <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
              Live
            </span>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="hc-surface rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <nav className="hc-surface relative z-10 flex h-full w-72 flex-col justify-between border-r border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
            <div>
              <div className="mb-6 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-accent-600 text-white">
                    <AudioWaveform className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                      VoiceBridge
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Accessibility Suite
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <ul className="space-y-1.5">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleNavClick(item.id)}
                        aria-current={active ? 'page' : undefined}
                        className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition ${
                          active
                            ? 'bg-gradient-to-r from-brand-600 to-accent-600 text-white shadow-sm'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900'
                        }`}
                      >
                        <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold">{item.label}</span>
                          <span
                            className={`block text-[11px] ${
                              active ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {item.subtitle}
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {renderStatusCard()}
          </nav>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside
        aria-label="Main navigation"
        className="hc-surface hidden w-72 shrink-0 flex-col justify-between border-r border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-950 lg:flex"
      >
        <div>
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="mb-8 flex w-full items-center gap-3 rounded-2xl p-1 text-left transition hover:opacity-90"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 via-brand-500 to-accent-600 text-white shadow-md shadow-brand-600/20">
              <AudioWaveform className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <span className="block font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                VoiceBridge
              </span>
              <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 hc-muted">
                Every Voice Matters.
              </span>
            </div>
          </button>

          <nav>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Workspace
            </p>
            <ul className="space-y-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`group flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left transition ${
                        active
                          ? 'bg-gradient-to-r from-brand-600 to-accent-600 text-white shadow-md shadow-brand-600/15'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900'
                      }`}
                    >
                      <Icon
                        className={`h-5 w-5 shrink-0 transition ${
                          active ? 'text-white' : 'text-slate-400 group-hover:text-brand-600 dark:group-hover:text-brand-400'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">{item.label}</span>
                        <span
                          className={`block text-[11px] ${
                            active ? 'text-white/85' : 'text-slate-500 dark:text-slate-400 hc-muted'
                          }`}
                        >
                          {item.subtitle}
                        </span>
                      </div>
                      {item.id === 'stt' && isListening && (
                        <span
                          aria-label="Microphone active"
                          className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-400 ring-4 ring-rose-400/25"
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        <div className="space-y-3">
          {renderStatusCard()}
          <p className="px-1 text-center text-[11px] text-slate-400 dark:text-slate-500">
            Browser-native Web Speech API • Privacy First
          </p>
        </div>
      </aside>
    </>
  );
}
