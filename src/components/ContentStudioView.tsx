import React, { useEffect, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  Sparkles,
} from 'lucide-react';
import {
  ContentFormat,
  ContentLength,
  ContentTone,
  GeneratedContentPack,
  StudioMode,
} from '../types/app';
import { CareerWriterPanel } from './CareerWriterPanel';
import { MarkdownView } from './MarkdownView';
import { WorkflowsView } from './WorkflowsView';

interface ContentStudioViewProps {
  initialTopic?: string;
  initialMode?: StudioMode;
  onConsumeInitialTopic?: () => void;
  onSaveToLibrary: (pack: GeneratedContentPack, formatLabel: string) => void;
  onSaveCareerToLibrary: (
    title: string,
    content: string,
    category: 'Content Pack' | 'Workflow Output',
    formatLabel?: string
  ) => void;
}

const FORMAT_OPTIONS: Array<{ id: ContentFormat; label: string }> = [
  { id: 'article', label: 'Article' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'newsletter', label: 'Newsletter' },
  { id: 'launch_brief', label: 'Launch Brief' },
  { id: 'video_script', label: 'Video Script' },
];

const TONE_OPTIONS: Array<{ id: ContentTone; label: string }> = [
  { id: 'executive', label: 'Executive' },
  { id: 'analytical', label: 'Analytical' },
  { id: 'conversational', label: 'Conversational' },
  { id: 'technical', label: 'Technical' },
];

const LENGTH_OPTIONS: Array<{ id: ContentLength; label: string }> = [
  { id: 'concise', label: 'Concise' },
  { id: 'standard', label: 'Standard' },
  { id: 'longform', label: 'Long-form' },
];

export const ContentStudioView: React.FC<ContentStudioViewProps> = ({
  initialTopic,
  initialMode,
  onConsumeInitialTopic,
  onSaveToLibrary,
  onSaveCareerToLibrary,
}) => {
  const [studioMode, setStudioMode] = useState<StudioMode>(initialMode || 'content');
  const [careerTarget, setCareerTarget] = useState<string>('');

  const [format, setFormat] = useState<ContentFormat>('article');
  const [tone, setTone] = useState<ContentTone>('executive');
  const [length, setLength] = useState<ContentLength>('standard');
  const [topic, setTopic] = useState('');
  const [audience, setAudience] = useState('Founders, product builders, and operations leaders');
  const [notes, setNotes] = useState('');

  const [isGenerating, setIsGenerating] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [pack, setPack] = useState<GeneratedContentPack | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    if (initialMode) {
      setStudioMode(initialMode);
    }
  }, [initialMode]);

  useEffect(() => {
    if (initialTopic && initialTopic.trim()) {
      if (initialMode === 'career') {
        setCareerTarget(initialTopic);
      } else {
        setTopic(initialTopic);
      }
      onConsumeInitialTopic?.();
    }
  }, [initialTopic, initialMode, onConsumeInitialTopic]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || isGenerating) return;

    setIsGenerating(true);
    setError(null);
    setSavedSuccess(false);

    try {
      const response = await fetch('/api/content/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topic.trim(),
          format,
          tone,
          length,
          audience: audience.trim(),
          notes: notes.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Content generation failed.');
      }
      setPack(data as GeneratedContentPack);
      setEditMode(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate content.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRefine = async (instruction: string) => {
    if (!pack || isRefining) return;
    setIsRefining(true);
    setError(null);
    try {
      const response = await fetch('/api/content/refine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: pack.bodyMarkdown,
          instruction,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Refinement failed.');
      }
      setPack((prev) => (prev ? { ...prev, bodyMarkdown: data.refinedMarkdown } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to refine draft.');
    } finally {
      setIsRefining(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleDownloadMd = () => {
    if (!pack) return;
    const fullDoc = `# ${pack.title}\n\n*${pack.subtitle}*\n\n${pack.bodyMarkdown}\n\n---\n\n### Social Teaser\n${pack.socialTeaser}\n`;
    const blob = new Blob([fullDoc], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${pack.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48) || 'draft'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatLabel = FORMAT_OPTIONS.find((f) => f.id === format)?.label || 'Article';
  const wordCount = pack
    ? pack.bodyMarkdown.trim().split(/\s+/).filter(Boolean).length
    : 0;

  return (
    <div className="space-y-5">
      {/* Studio Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 sm:px-5 dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50">
          Content Studio
        </h1>

        <div className="flex gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setStudioMode('content')}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              studioMode === 'content'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-50'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            Content Packs
          </button>
          <button
            type="button"
            onClick={() => setStudioMode('career')}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              studioMode === 'career'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-50'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            Resume &amp; Cover Letter
          </button>
          <button
            type="button"
            onClick={() => setStudioMode('workflows')}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              studioMode === 'workflows'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-50'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            Automations
          </button>
        </div>
      </div>

      {studioMode === 'career' ? (
        <CareerWriterPanel
          initialTarget={careerTarget}
          onConsumeInitialTarget={() => setCareerTarget('')}
          onSaveToLibrary={onSaveCareerToLibrary}
        />
      ) : studioMode === 'workflows' ? (
        <WorkflowsView onSaveToLibrary={onSaveCareerToLibrary} />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left Configuration Form */}
          <form
            onSubmit={handleGenerate}
            className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-4"
          >
            <div>
              <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-50">
                Multi-Channel Generator
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Draft, headlines, social teaser &amp; newsletter blurb in one pass
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Format
              </label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {FORMAT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFormat(opt.id)}
                    className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      format === opt.id
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="studio-topic"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Topic or Source Brief
              </label>
              <textarea
                id="studio-topic"
                rows={4}
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Describe what you want to publish, key thesis, or paste rough notes..."
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="studio-audience"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Target Audience
              </label>
              <input
                id="studio-audience"
                type="text"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Editorial Tone
                </label>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {TONE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTone(opt.id)}
                      className={`min-h-[38px] rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        tone === opt.id
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Length Target
                </label>
                <div className="mt-2 grid grid-cols-3 gap-1.5">
                  {LENGTH_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLength(opt.id)}
                      className={`min-h-[38px] rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        length === opt.id
                          ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="studio-notes"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Brand Voice / Constraints (Optional)
              </label>
              <input
                id="studio-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Avoid buzzwords, include 3 actionable steps"
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              disabled={!topic.trim() || isGenerating}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Sparkles className="h-4 w-4" />
              <span>{isGenerating ? 'Generating Pack...' : 'Generate Content Pack'}</span>
            </button>
          </form>

          {/* Right Editorial Canvas */}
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
                <div className="h-7 w-2/3 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
                <div className="h-4 w-1/2 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
                <div className="pt-4 space-y-2.5">
                  <div className="h-3.5 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
                  <div className="h-3.5 w-11/12 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
                  <div className="h-3.5 w-4/5 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
                </div>
              </div>
            ) : !pack ? (
              <div className="flex min-h-[420px] flex-col items-center justify-center p-8 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  <FileText className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
                  Ready to draft your next content pack
                </h3>
                <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
                  Configure your format, audience, and brief on the left to automatically generate a
                  full draft, three headline hooks, a social teaser, and a newsletter blurb.
                </p>
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 sm:px-6 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <span>{formatLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{tone}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{wordCount} words</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{pack.estimatedReadMinutes} min read</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditMode(!editMode)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      {editMode ? <Eye className="h-3.5 w-3.5" /> : <Edit3 className="h-3.5 w-3.5" />}
                      <span>{editMode ? 'Preview' : 'Edit'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy('body', pack.bodyMarkdown)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      {copiedKey === 'body' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedKey === 'body' ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadMd}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Export .md</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSaveToLibrary(pack, formatLabel);
                        setSavedSuccess(true);
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 whitespace-nowrap"
                    >
                      {savedSuccess ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400 dark:text-emerald-600" />
                      ) : (
                        <BookmarkPlus className="h-3.5 w-3.5" />
                      )}
                      <span>{savedSuccess ? 'Saved' : 'Save'}</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 sm:px-6 dark:border-slate-800 dark:bg-slate-950/40">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Quick Refine:
                  </span>
                  {[
                    { label: 'Make Shorter', instr: 'Condense by 35% while keeping every core insight.' },
                    { label: 'Punchier Hooks', instr: 'Sharpen the opening hook and subheadings for stronger punch.' },
                    { label: 'More Executive', instr: 'Elevate to a crisp, data-minded executive briefing tone.' },
                    { label: 'Add Examples', instr: 'Enrich with 2 concrete real-world examples.' },
                  ].map((action) => (
                    <button
                      key={action.label}
                      type="button"
                      disabled={isRefining}
                      onClick={() => handleRefine(action.instr)}
                      className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:text-blue-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-blue-700 whitespace-nowrap"
                    >
                      {action.label}
                    </button>
                  ))}
                  {isRefining && (
                    <span className="text-xs text-blue-600 dark:text-blue-400">Refining draft...</span>
                  )}
                </div>

                <div className="p-5 sm:p-8">
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
                    {pack.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {pack.subtitle}
                  </p>

                  <div className="mt-6">
                    {editMode ? (
                      <textarea
                        rows={16}
                        value={pack.bodyMarkdown}
                        onChange={(e) =>
                          setPack((prev) => (prev ? { ...prev, bodyMarkdown: e.target.value } : prev))
                        }
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    ) : (
                      <MarkdownView content={pack.bodyMarkdown} />
                    )}
                  </div>

                  <div className="mt-8 border-t border-slate-200 pt-6 space-y-6 dark:border-slate-800">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Alternative Headline Hooks
                      </h3>
                      <ul className="mt-2.5 space-y-2">
                        {pack.headlineVariants.map((variant, idx) => (
                          <li
                            key={idx}
                            className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300"
                          >
                            <span>{variant}</span>
                            <button
                              type="button"
                              onClick={() => handleCopy(`h-${idx}`, variant)}
                              aria-label={`Copy headline ${idx + 1}`}
                              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                            >
                              {copiedKey === `h-${idx}` ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            Social Teaser
                          </h4>
                          <button
                            type="button"
                            onClick={() => handleCopy('social', pack.socialTeaser)}
                            className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                          >
                            {copiedKey === 'social' ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                          {pack.socialTeaser}
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            Newsletter Blurb
                          </h4>
                          <button
                            type="button"
                            onClick={() => handleCopy('news', pack.newsletterBlurb)}
                            className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                          >
                            {copiedKey === 'news' ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                          {pack.newsletterBlurb}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
