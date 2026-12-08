import {
  AlertCircle,
  Calendar,
  Check,
  Clock,
  Copy,
  Download,
  Edit3,
  Globe,
  History,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { SPEECH_LANGUAGES, getLanguageLabel } from '../constants/languages';
import type { TranscriptRecord, UpdateTranscriptPayload } from '../types/voicebridge';
import { downloadTranscriptTxt, formatDateTime, formatDuration } from '../utils/session';

interface HistoryViewProps {
  records: TranscriptRecord[];
  isLoading: boolean;
  error: string | null;
  searchQuery: string;
  onChangeSearchQuery: (q: string) => void;
  languageFilter: string;
  onChangeLanguageFilter: (lang: string) => void;
  onRefresh: () => void;
  onUpdateRecord: (id: string, payload: UpdateTranscriptPayload) => Promise<boolean>;
  onDeleteRecord: (id: string) => Promise<boolean>;
  onOpenInTts: (text: string, preferredLang?: string) => void;
  fontSizeClass: string;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, description?: string) => void;
}

export function HistoryView({
  records,
  isLoading,
  error,
  searchQuery,
  onChangeSearchQuery,
  languageFilter,
  onChangeLanguageFilter,
  onRefresh,
  onUpdateRecord,
  onDeleteRecord,
  onOpenInTts,
  fontSizeClass,
  onNotify,
}: HistoryViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editText, setEditText] = useState('');
  const [editTranslatedText, setEditTranslatedText] = useState('');
  const [editLanguage, setEditLanguage] = useState('en-US');
  const [editOutputLanguage, setEditOutputLanguage] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const startEditing = (record: TranscriptRecord) => {
    setEditingId(record.id);
    setEditTitle(record.session_title || 'VoiceBridge Session');
    setEditText(record.original_text);
    setEditTranslatedText(record.translated_text || '');
    setEditLanguage(record.input_language || 'en-US');
    setEditOutputLanguage(record.output_language || '');
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditTitle('');
    setEditText('');
    setEditTranslatedText('');
    setEditOutputLanguage('');
  };

  const handleSaveEdit = async (id: string) => {
    if (!editText.trim()) {
      onNotify('warning', 'Transcript cannot be empty');
      return;
    }
    setSavingId(id);
    const ok = await onUpdateRecord(id, {
      original_text: editText.trim(),
      translated_text: editTranslatedText.trim(),
      input_language: editLanguage,
      output_language: editOutputLanguage,
      session_title: editTitle.trim() || 'VoiceBridge Session',
    });
    setSavingId(null);
    if (ok) {
      setEditingId(null);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    const ok = await onDeleteRecord(id);
    setDeletingId(null);
    if (ok) {
      setConfirmDeleteId(null);
    }
  };

  const handleCopy = async (record: TranscriptRecord) => {
    try {
      await navigator.clipboard.writeText(record.original_text);
      setCopiedId(record.id);
      onNotify('success', 'Copied transcript to clipboard');
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onNotify('error', 'Clipboard unavailable');
    }
  };

  const handleDownloadRecord = (record: TranscriptRecord) => {
    if (record.translated_text) {
      const content = [
        `VoiceBridge Saved Session: ${record.session_title || 'VoiceBridge Session'}`,
        `Saved: ${formatDateTime(record.created_at)}`,
        `Input Language: ${getLanguageLabel(record.input_language)}`,
        `Output Language: ${getLanguageLabel(record.output_language || record.input_language)}`,
        '',
        '--- Original Transcript ---',
        record.original_text,
        '',
        '--- Translated Output ---',
        record.translated_text,
      ].join('\n');
      downloadTranscriptTxt(content, 'voicebridge-saved-bilingual');
    } else {
      downloadTranscriptTxt(record.original_text, 'voicebridge-saved');
    }
    onNotify('success', 'Downloaded transcript (.txt)');
  };

  return (
    <div className="space-y-6">
      {/* Header + Filters */}
      <section className="hc-surface rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Saved Transcript History
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 hc-muted">
              Retrieve, search, edit, export, or delete transcripts stored in Supabase PostgreSQL.
            </p>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="hc-surface inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onChangeSearchQuery(e.target.value)}
              placeholder="Search transcripts, translations, or session titles..."
              aria-label="Search saved transcripts"
              className="hc-surface w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <select
              value={languageFilter}
              onChange={(e) => onChangeLanguageFilter(e.target.value)}
              aria-label="Filter transcripts by language"
              className="hc-surface w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="all">All Languages</option>
              {SPEECH_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Backend / Supabase Error State */}
      {error && (
        <div
          role="alert"
          className="hc-surface flex flex-col justify-between gap-4 rounded-3xl border border-rose-300 bg-rose-50 p-6 text-rose-950 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-100 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
            <div>
              <h2 className="text-sm font-bold">Could Not Load Transcript History</h2>
              <p className="mt-1 text-sm opacity-90">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-700"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry Connection
          </button>
        </div>
      )}

      {/* Loading State */}
      {isLoading && records.length === 0 && (
        <div className="hc-surface flex flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <Loader2 className="h-8 w-8 animate-spin text-brand-600 dark:text-brand-400" />
          <p className="mt-3 text-sm font-medium text-slate-600 dark:text-slate-300">
            Fetching saved transcripts from Supabase...
          </p>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !error && records.length === 0 && (
        <div className="hc-surface flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300">
            <History className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-slate-900 dark:text-white">
            No Saved Transcripts Found
          </h2>
          <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400 hc-muted">
            {searchQuery || languageFilter !== 'all'
              ? 'No transcripts match your current search or language filter.'
              : 'Record speech in Speech-to-Text or type a message in Text-to-Speech, then click Save to History.'}
          </p>
        </div>
      )}

      {/* Transcript Cards */}
      <div className="space-y-4">
        {records.map((record) => {
          const isEditing = editingId === record.id;
          const isConfirmingDelete = confirmDeleteId === record.id;
          const isSavingThis = savingId === record.id;
          const isDeletingThis = deletingId === record.id;

          return (
            <article
              key={record.id}
              className="hc-surface rounded-3xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-brand-200 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
            >
              {/* Metadata Header */}
              <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {record.session_title || 'VoiceBridge Session'}
                    </h2>
                    <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                      {record.source === 'text-to-speech'
                        ? 'Text-to-Speech'
                        : 'Speech-to-Text'}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-accent-50 px-2.5 py-0.5 text-xs font-semibold text-accent-700 dark:bg-accent-950/80 dark:text-accent-300">
                      <Globe className="h-3 w-3" aria-hidden="true" />
                      {getLanguageLabel(record.input_language)}
                      {record.output_language && record.output_language !== record.input_language
                        ? ` → ${getLanguageLabel(record.output_language)}`
                        : ''}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400 hc-muted">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatDateTime(record.created_at)}
                    </span>
                    {record.duration_seconds > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatDuration(record.duration_seconds)}
                      </span>
                    )}
                    <span>
                      {record.wordCount} words • {record.characterCount} chars
                    </span>
                    {record.session_id && (
                      <span className="font-mono text-[11px] opacity-80">
                        Session: {record.session_id.slice(0, 12)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Action buttons */}
                {!isEditing && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenInTts(record.original_text, record.input_language)}
                      title="Open in Text-to-Speech"
                      className="hc-surface inline-flex items-center gap-1 rounded-xl border border-accent-200 bg-accent-50 px-2.5 py-1.5 text-xs font-semibold text-accent-700 hover:bg-accent-100 dark:border-accent-800 dark:bg-accent-950/60 dark:text-accent-200"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Speak
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopy(record)}
                      className="hc-surface inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {copiedId === record.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedId === record.id ? 'Copied' : 'Copy'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDownloadRecord(record)}
                      className="hc-surface inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      .txt
                    </button>

                    <button
                      type="button"
                      onClick={() => startEditing(record)}
                      className="hc-surface inline-flex items-center gap-1 rounded-xl border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100 dark:border-brand-800 dark:bg-brand-950/60 dark:text-brand-200"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </button>

                    {!isConfirmingDelete ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(record.id)}
                        className="hc-surface inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:bg-slate-800 dark:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Delete
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete(record.id)}
                          disabled={isDeletingThis}
                          className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                        >
                          {isDeletingThis ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            'Confirm'
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-xl border border-slate-200 px-2 py-1.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Transcript Body or Inline Editor */}
              {isEditing ? (
                <div className="mt-4 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor={`edit-title-${record.id}`}
                        className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
                      >
                        Session Title
                      </label>
                      <input
                        id={`edit-title-${record.id}`}
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        maxLength={160}
                        className="hc-surface w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`edit-lang-${record.id}`}
                        className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
                      >
                        Input Language
                      </label>
                      <select
                        id={`edit-lang-${record.id}`}
                        value={editLanguage}
                        onChange={(e) => setEditLanguage(e.target.value)}
                        className="hc-surface w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      >
                        {SPEECH_LANGUAGES.map((lang) => (
                          <option key={lang.code} value={lang.code}>
                            {lang.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor={`edit-out-lang-${record.id}`}
                        className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
                      >
                        Output Language
                      </label>
                      <select
                        id={`edit-out-lang-${record.id}`}
                        value={editOutputLanguage}
                        onChange={(e) => setEditOutputLanguage(e.target.value)}
                        className="hc-surface w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      >
                        <option value="">None (Same as input)</option>
                        {SPEECH_LANGUAGES.map((lang) => (
                          <option key={lang.code} value={lang.code}>
                            {lang.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor={`edit-text-${record.id}`}
                      className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
                    >
                      Original Transcript Text
                    </label>
                    <textarea
                      id={`edit-text-${record.id}`}
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      rows={4}
                      className={`hc-surface w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white ${fontSizeClass}`}
                    />
                  </div>

                  {(editTranslatedText || editOutputLanguage) && (
                    <div>
                      <label
                        htmlFor={`edit-translated-${record.id}`}
                        className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
                      >
                        Translated Text
                      </label>
                      <textarea
                        id={`edit-translated-${record.id}`}
                        value={editTranslatedText}
                        onChange={(e) => setEditTranslatedText(e.target.value)}
                        rows={3}
                        className={`hc-surface w-full rounded-2xl border border-accent-200 bg-accent-50/30 p-3 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white ${fontSizeClass}`}
                      />
                    </div>
                  )}

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={cancelEditing}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(record.id)}
                      disabled={isSavingThis}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                    >
                      {isSavingThis ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                      {isSavingThis ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <p
                    className={`whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-100 ${fontSizeClass}`}
                  >
                    {record.original_text}
                  </p>
                  {record.translated_text && (
                    <div className="hc-surface rounded-2xl border border-accent-200/80 bg-accent-50/40 p-4 dark:border-accent-900/70 dark:bg-accent-950/30">
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-accent-700 dark:text-accent-300">
                          Translated ({getLanguageLabel(record.output_language || record.input_language)})
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenInTts(record.translated_text, record.output_language)
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-accent-100 px-2 py-1 text-xs font-semibold text-accent-800 hover:bg-accent-200 dark:bg-accent-900/60 dark:text-accent-200"
                          >
                            <Volume2 className="h-3 w-3" aria-hidden="true" />
                            Speak Translation
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              downloadTranscriptTxt(
                                record.translated_text,
                                'voicebridge-translated'
                              );
                              onNotify('success', 'Downloaded translated text (.txt)');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-accent-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-accent-800 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <Download className="h-3 w-3" aria-hidden="true" />
                            .txt
                          </button>
                        </div>
                      </div>
                      <p
                        className={`whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-100 ${fontSizeClass}`}
                      >
                        {record.translated_text}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
