import React, { useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Copy,
  Play,
  Plus,
  Trash2,
  Workflow,
} from 'lucide-react';
import { WORKFLOW_PRESETS } from '../data/presets';
import { WorkflowStageDefinition, WorkflowStageResult } from '../types/app';
import { MarkdownView } from './MarkdownView';

interface WorkflowsViewProps {
  onSaveToLibrary: (title: string, content: string, category: 'Workflow Output') => void;
}

export const WorkflowsView: React.FC<WorkflowsViewProps> = ({ onSaveToLibrary }) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(WORKFLOW_PRESETS[0].id);
  const [stages, setStages] = useState<WorkflowStageDefinition[]>(WORKFLOW_PRESETS[0].stages);
  const [rawInput, setRawInput] = useState('');
  const [results, setResults] = useState<WorkflowStageResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedRun, setSavedRun] = useState(false);

  const [newStageName, setNewStageName] = useState('');
  const [newStageInstruction, setNewStageInstruction] = useState('');
  const [showAddStage, setShowAddStage] = useState(false);

  const activePreset =
    WORKFLOW_PRESETS.find((p) => p.id === selectedPresetId) || WORKFLOW_PRESETS[0];

  const handleSelectPreset = (presetId: string) => {
    const preset = WORKFLOW_PRESETS.find((p) => p.id === presetId);
    if (!preset || isRunning) return;
    setSelectedPresetId(preset.id);
    setStages(preset.stages);
    setResults([]);
    setError(null);
    setSavedRun(false);
  };

  const handleAddStage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStageName.trim() || !newStageInstruction.trim()) return;
    const idx = stages.length + 1;
    const prefix = idx < 10 ? `0${idx}.` : `${idx}.`;
    setStages((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        name: `${prefix} ${newStageName.trim()}`,
        instruction: newStageInstruction.trim(),
      },
    ]);
    setNewStageName('');
    setNewStageInstruction('');
    setShowAddStage(false);
  };

  const handleRemoveStage = (id: string) => {
    if (stages.length <= 1 || isRunning) return;
    setStages((prev) => prev.filter((s) => s.id !== id));
  };

  const handleRunPipeline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawInput.trim() || stages.length === 0 || isRunning) return;

    setIsRunning(true);
    setError(null);
    setSavedRun(false);
    setResults(
      stages.map((s) => ({
        stageId: s.id,
        stageName: s.name,
        status: 'pending',
        output: '',
      }))
    );

    try {
      const response = await fetch('/api/workflows/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawInput: rawInput.trim(),
          stages,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error(`Pipeline request failed (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const ev of events) {
          const line = ev.trim();
          if (!line.startsWith('data:')) continue;
          const payload = JSON.parse(line.slice(5).trim()) as {
            type: string;
            stageId?: string;
            output?: string;
            durationMs?: number;
            error?: string;
          };

          if (payload.type === 'stage_start' && payload.stageId) {
            setResults((prev) =>
              prev.map((r) => (r.stageId === payload.stageId ? { ...r, status: 'running' } : r))
            );
          } else if (payload.type === 'stage_complete' && payload.stageId) {
            setResults((prev) =>
              prev.map((r) =>
                r.stageId === payload.stageId
                  ? {
                      ...r,
                      status: 'completed',
                      output: payload.output || '',
                      durationMs: payload.durationMs,
                    }
                  : r
              )
            );
          } else if (payload.type === 'error') {
            throw new Error(payload.error || 'Pipeline execution failed.');
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Pipeline execution error.';
      setError(msg);
      setResults((prev) =>
        prev.map((r) => (r.status === 'running' ? { ...r, status: 'error' } : r))
      );
    } finally {
      setIsRunning(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleSaveAll = () => {
    const completed = results.filter((r) => r.status === 'completed' && r.output);
    if (completed.length === 0) return;
    const combined = completed
      .map((r) => `## ${r.stageName}\n\n${r.output}`)
      .join('\n\n---\n\n');
    const title = `${activePreset.name} — ${rawInput.trim().slice(0, 42)}`;
    onSaveToLibrary(title, combined, 'Workflow Output');
    setSavedRun(true);
  };

  const hasCompletedOutputs = results.some((r) => r.status === 'completed');

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left Pipeline Builder */}
      <form
        onSubmit={handleRunPipeline}
        className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5"
      >
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Automated Workflows
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Chain multi-step AI transformations from one source brief
          </p>
        </div>

        {/* Preset Selector */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Pipeline Template
          </label>
          <div className="mt-2 space-y-2">
            {WORKFLOW_PRESETS.map((preset) => {
              const active = preset.id === selectedPresetId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                    active
                      ? 'border-blue-600 bg-blue-50/50 dark:border-blue-500 dark:bg-blue-950/30'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {preset.name}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {preset.summary}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Stages List */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Pipeline Stages ({stages.length})
            </span>
            <button
              type="button"
              onClick={() => setShowAddStage(!showAddStage)}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Stage</span>
            </button>
          </div>

          {showAddStage && (
            <div className="mt-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5 dark:border-slate-700 dark:bg-slate-950">
              <input
                type="text"
                value={newStageName}
                onChange={(e) => setNewStageName(e.target.value)}
                placeholder="Stage name (e.g., Executive Summary)"
                className="min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <textarea
                rows={2}
                value={newStageInstruction}
                onChange={(e) => setNewStageInstruction(e.target.value)}
                placeholder="What should the AI produce in this stage?"
                className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddStage(false)}
                  className="rounded-lg px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAddStage}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
                >
                  Save Stage
                </button>
              </div>
            </div>
          )}

          <div className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {stages.map((stage) => (
              <div key={stage.id} className="flex items-start justify-between gap-3 p-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {stage.name}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {stage.instruction}
                  </p>
                </div>
                {stages.length > 1 && (
                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => handleRemoveStage(stage.id)}
                    aria-label={`Remove ${stage.name}`}
                    className="flex min-h-[32px] min-w-[32px] shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-red-600 disabled:opacity-40 dark:hover:bg-slate-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Raw Source Input */}
        <div>
          <label
            htmlFor="workflow-input"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Source Input
          </label>
          <textarea
            id="workflow-input"
            rows={4}
            required
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder={activePreset.inputPlaceholder}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <button
          type="submit"
          disabled={!rawInput.trim() || isRunning}
          className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Play className="h-4 w-4" />
          <span>{isRunning ? 'Executing Pipeline...' : 'Run Automated Pipeline'}</span>
        </button>
      </form>

      {/* Right Stage Execution Output */}
      <section className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-6 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Execution Output
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Each stage builds sequentially on the previous stage’s output
            </p>
          </div>
          {hasCompletedOutputs && !isRunning && (
            <button
              type="button"
              onClick={handleSaveAll}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 whitespace-nowrap"
            >
              {savedRun ? (
                <Check className="h-3.5 w-3.5 text-emerald-400 dark:text-emerald-600" />
              ) : (
                <BookmarkPlus className="h-3.5 w-3.5" />
              )}
              <span>{savedRun ? 'Saved Pack' : 'Save Full Run'}</span>
            </button>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="m-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
          >
            {error}
          </div>
        )}

        {results.length === 0 ? (
          <div className="flex min-h-[420px] flex-col items-center justify-center p-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              <Workflow className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
              No pipeline run active
            </h3>
            <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
              Choose a template, adjust stages if needed, paste your raw notes or topic on the
              left, and run the automated sequence.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {results.map((stage) => (
              <div key={stage.stageId} className="p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <span>{stage.stageName}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span
                      className={
                        stage.status === 'completed'
                          ? 'font-medium text-emerald-700 dark:text-emerald-400'
                          : stage.status === 'running'
                          ? 'font-medium text-blue-600 dark:text-blue-400'
                          : stage.status === 'error'
                          ? 'font-medium text-red-600 dark:text-red-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }
                    >
                      {stage.status === 'completed'
                        ? 'Completed'
                        : stage.status === 'running'
                        ? 'Running...'
                        : stage.status === 'error'
                        ? 'Failed'
                        : 'Queued'}
                    </span>
                    {stage.durationMs !== undefined && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                          ·
                        </span>
                        <span className="font-mono text-slate-500 dark:text-slate-400">
                          {(stage.durationMs / 1000).toFixed(1)}s
                        </span>
                      </>
                    )}
                    {stage.output && (
                      <button
                        type="button"
                        onClick={() => handleCopy(stage.stageId, stage.output)}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        {copiedId === stage.stageId ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedId === stage.stageId ? 'Copied' : 'Copy'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {stage.status === 'running' && (
                  <div className="mt-3 space-y-2">
                    <div className="h-3.5 w-3/4 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                    <div className="h-3.5 w-1/2 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
                  </div>
                )}

                {stage.output && (
                  <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                    <MarkdownView content={stage.output} />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
