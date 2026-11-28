import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Briefcase,
  Check,
  Copy,
  Download,
  Edit3,
  Eye,
  Sparkles,
} from 'lucide-react';
import {
  CareerDocType,
  CareerDocumentResult,
  CareerVoiceStyle,
} from '../types/app';
import { MarkdownView } from './MarkdownView';

interface CareerWriterPanelProps {
  initialTarget?: string;
  onConsumeInitialTarget?: () => void;
  onSaveToLibrary: (title: string, content: string, category: 'Content Pack', formatLabel: string) => void;
}

const AI_CLICHE_PATTERNS = [
  'delve',
  'tapestry',
  'testament',
  'beacon',
  'synergy',
  'holistic',
  'seamless',
  'seamlessly',
  'leverage',
  'spearheaded',
  'fast-paced environment',
  'proven track record',
  'express my sincere interest',
  'thrilled to apply',
  'esteemed',
  'dynamic professional',
  'game-changer',
  'furthermore',
  'moreover',
];

function analyzeTextNaturalness(text: string) {
  const lower = text.toLowerCase();
  const flagged = AI_CLICHE_PATTERNS.filter((phrase) => lower.includes(phrase));

  const sentences = text
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.split(/\s+/).filter(Boolean).length >= 2);

  const lengths = sentences.map((s) => s.split(/\s+/).filter(Boolean).length);
  const minLen = lengths.length > 0 ? Math.min(...lengths) : 0;
  const maxLen = lengths.length > 0 ? Math.max(...lengths) : 0;
  const words = text.trim().split(/\s+/).filter(Boolean).length;

  return {
    words,
    flagged,
    minLen,
    maxLen,
    variedRhythm: maxLen - minLen >= 8,
  };
}

export const CareerWriterPanel: React.FC<CareerWriterPanelProps> = ({
  initialTarget,
  onConsumeInitialTarget,
  onSaveToLibrary,
}) => {
  const [mode, setMode] = useState<'create' | 'humanize'>('create');
  const [docType, setDocType] = useState<CareerDocType>('cover_letter');
  const [voiceStyle, setVoiceStyle] = useState<CareerVoiceStyle>('direct');
  const [targetRole, setTargetRole] = useState('');
  const [background, setBackground] = useState('');
  const [existingDraft, setExistingDraft] = useState('');

  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CareerDocumentResult | null>(null);
  const [activeDocTab, setActiveDocTab] = useState<'cover_letter' | 'resume'>('cover_letter');
  const [editMode, setEditMode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (initialTarget && initialTarget.trim()) {
      setTargetRole(initialTarget);
      setMode('create');
      setDocType('cover_letter');
      onConsumeInitialTarget?.();
    }
  }, [initialTarget, onConsumeInitialTarget]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGenerating) return;

    setIsGenerating(true);
    setError(null);
    setSaved(false);

    try {
      const response = await fetch('/api/career/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          documentType: docType,
          voiceStyle,
          targetRole: targetRole.trim(),
          background: background.trim(),
          existingDraft: existingDraft.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not generate document.');
      }
      const typed = data as CareerDocumentResult;
      setResult(typed);
      setActiveDocTab(typed.coverLetterMarkdown ? 'cover_letter' : 'resume');
      setEditMode(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setIsGenerating(false);
    }
  };

  const activeMarkdown = result
    ? activeDocTab === 'cover_letter'
      ? result.coverLetterMarkdown || result.resumeMarkdown
      : result.resumeMarkdown || result.coverLetterMarkdown
    : '';

  const diagnostics = useMemo(() => analyzeTextNaturalness(activeMarkdown), [activeMarkdown]);

  const handleUpdateActiveMarkdown = (val: string) => {
    if (!result) return;
    if (activeDocTab === 'cover_letter' && result.coverLetterMarkdown) {
      setResult({ ...result, coverLetterMarkdown: val });
    } else {
      setResult({ ...result, resumeMarkdown: val });
    }
  };

  const handleCopy = async () => {
    if (!activeMarkdown) return;
    await navigator.clipboard.writeText(activeMarkdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    if (!activeMarkdown) return;
    const blob = new Blob([activeMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeDocTab === 'resume' ? 'resume' : 'cover-letter'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSave = () => {
    if (!activeMarkdown) return;
    const label = activeDocTab === 'resume' ? 'Resume / CV' : 'Cover Letter';
    const title = targetRole.trim()
      ? `${label} — ${targetRole.trim().slice(0, 48)}`
      : `${label} Draft`;
    onSaveToLibrary(title, activeMarkdown, 'Content Pack', label);
    setSaved(true);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left Builder Column */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-4"
      >
        <div>
          <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Human-Voice Resume &amp; Cover Letter
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Grounded in your real facts with varied sentence rhythm and zero robotic AI clichés
          </p>
        </div>

        {/* Create vs Humanize */}
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setMode('create')}
            className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              mode === 'create'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-50'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            Write Fresh
          </button>
          <button
            type="button"
            onClick={() => setMode('humanize')}
            className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              mode === 'humanize'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-50'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            Humanize Draft
          </button>
        </div>

        {/* Document Type */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Document
          </label>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'cover_letter', label: 'Cover Letter' },
                { id: 'resume', label: 'Resume / CV' },
                { id: 'both', label: 'Both' },
              ] as Array<{ id: CareerDocType; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDocType(opt.id)}
                className={`min-h-[38px] rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  docType === opt.id
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Voice Style */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Human Voice Style
          </label>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'direct', label: 'Direct & Plain' },
                { id: 'warm', label: 'Warm & Personal' },
                { id: 'academic', label: 'Scholarship' },
                { id: 'technical', label: 'Technical' },
              ] as Array<{ id: CareerVoiceStyle; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setVoiceStyle(opt.id)}
                className={`min-h-[38px] rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  voiceStyle === opt.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Target Role / Scholarship */}
        <div>
          <label
            htmlFor="career-target"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Target Job or Scholarship
          </label>
          <input
            id="career-target"
            type="text"
            required={mode === 'create'}
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder="e.g., Data Analyst at UNDP Malawi, or Chevening Scholarship"
            className="mt-1.5 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        {mode === 'humanize' && (
          <div>
            <label
              htmlFor="career-existing"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Paste Existing Draft to Rewrite
            </label>
            <textarea
              id="career-existing"
              rows={5}
              required
              value={existingDraft}
              onChange={(e) => setExistingDraft(e.target.value)}
              placeholder="Paste any stiff or AI-sounding draft here to strip clichés and rewrite in natural human language..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        )}

        <div>
          <label
            htmlFor="career-bg"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            {mode === 'create'
              ? 'Your Real Experience, Skills & Results'
              : 'Extra Real Details to Weave In (Optional)'}
          </label>
          <textarea
            id="career-bg"
            rows={mode === 'create' ? 5 : 3}
            required={mode === 'create'}
            value={background}
            onChange={(e) => setBackground(e.target.value)}
            placeholder="List real degrees, past jobs, projects you built, volunteer work, and real numbers (e.g., BSc Economics UNIMA 2023, managed 400-farmer survey in Dedza, Python & SQL)..."
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <button
          type="submit"
          disabled={isGenerating}
          className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Sparkles className="h-4 w-4" />
          <span>
            {isGenerating
              ? 'Drafting Naturally...'
              : mode === 'humanize'
              ? 'Rewrite & Humanize Draft'
              : 'Generate Human-Tone Draft'}
          </span>
        </button>
      </form>

      {/* Right Output Column */}
      <section className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-8">
        {error && (
          <div
            role="alert"
            className="m-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
          >
            {error}
          </div>
        )}

        {isGenerating ? (
          <div className="p-6 sm:p-8 space-y-4">
            <div className="h-6 w-1/2 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-3.5 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-3.5 w-11/12 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-3.5 w-4/5 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
          </div>
        ) : !result ? (
          <div className="flex min-h-[420px] flex-col items-center justify-center p-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              <Briefcase className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
              Authentic resumes &amp; cover letters
            </h3>
            <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
              Share your genuine experience or paste an existing draft on the left. Malawi AI strips
              predictable AI buzzwords, varies sentence cadence, and marks places where adding one
              personal anecdote makes it unmistakably yours.
            </p>
          </div>
        ) : (
          <div>
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 sm:px-6 dark:border-slate-800">
              <div className="flex items-center gap-2">
                {result.coverLetterMarkdown && result.resumeMarkdown ? (
                  <div className="flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setActiveDocTab('cover_letter')}
                      className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                        activeDocTab === 'cover_letter'
                          ? 'bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Cover Letter
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveDocTab('resume')}
                      className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                        activeDocTab === 'resume'
                          ? 'bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Resume / CV
                    </button>
                  </div>
                ) : (
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {result.coverLetterMarkdown ? 'Cover Letter' : 'Resume / CV'}
                  </span>
                )}
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  · {diagnostics.words} words
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditMode(!editMode)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {editMode ? <Eye className="h-3.5 w-3.5" /> : <Edit3 className="h-3.5 w-3.5" />}
                  <span>{editMode ? 'Preview' : 'Edit'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export .md</span>
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                >
                  {saved ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400 dark:text-emerald-600" />
                  ) : (
                    <BookmarkPlus className="h-3.5 w-3.5" />
                  )}
                  <span>{saved ? 'Saved' : 'Save'}</span>
                </button>
              </div>
            </div>

            {/* Draft Body */}
            <div className="p-5 sm:p-7">
              {editMode ? (
                <textarea
                  rows={16}
                  value={activeMarkdown}
                  onChange={(e) => handleUpdateActiveMarkdown(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              ) : (
                <MarkdownView content={activeMarkdown} />
              )}

              {/* Naturalness & Personalization Audit */}
              <div className="mt-8 grid grid-cols-1 gap-4 border-t border-slate-200 pt-6 sm:grid-cols-2 dark:border-slate-800">
                <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Cliché &amp; Cadence Check
                  </h4>
                  <div className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <p>
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        Flagged AI buzzwords in draft:{' '}
                      </span>
                      {diagnostics.flagged.length === 0 ? (
                        <span className="font-medium text-emerald-700 dark:text-emerald-400">
                          0 detected
                        </span>
                      ) : (
                        <span className="font-medium text-amber-700 dark:text-amber-400">
                          {diagnostics.flagged.join(', ')}
                        </span>
                      )}
                    </p>
                    {diagnostics.maxLen > 0 && (
                      <p>
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          Sentence length range:{' '}
                        </span>
                        <span className="font-mono">
                          {diagnostics.minLen}–{diagnostics.maxLen} words
                        </span>{' '}
                        ({diagnostics.variedRhythm ? 'natural variation' : 'tight cadence'})
                      </p>
                    )}
                    {result.clichesAvoided.length > 0 && (
                      <p className="text-slate-500 dark:text-slate-400">
                        Stripped/avoided: {result.clichesAvoided.join(', ')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Make It Unmistakably Yours
                  </h4>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {result.personalizationTips.map((tip, i) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
