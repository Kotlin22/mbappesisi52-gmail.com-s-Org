import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  BookmarkPlus,
  Check,
  Copy,
  ListChecks,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { ASSISTANT_PERSONAS } from '../data/presets';
import { AssistantPersonaId, ChatMessage, TaskItem } from '../types/app';
import { MarkdownView } from './MarkdownView';

interface AssistantViewProps {
  tasks: TaskItem[];
  onToggleTask: (id: string) => void;
  onAddTask: (title: string, priority?: TaskItem['priority']) => void;
  onDeleteTask: (id: string) => void;
  onReorderTasks: (
    ordered: Array<{ id: string; priority: string; dueLabel: string; rationale: string }>
  ) => void;
  onSaveToLibrary: (title: string, content: string, category: 'Assistant Brief') => void;
  onSendToStudio: (brief: string) => void;
}

export const AssistantView: React.FC<AssistantViewProps> = ({
  tasks,
  onToggleTask,
  onAddTask,
  onDeleteTask,
  onReorderTasks,
  onSaveToLibrary,
  onSendToStudio,
}) => {
  const [personaId, setPersonaId] = useState<AssistantPersonaId>('executive');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [isPrioritizing, setIsPrioritizing] = useState(false);
  const [focusSummary, setFocusSummary] = useState<string | null>(null);
  const [taskError, setTaskError] = useState<string | null>(null);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const activePersona = ASSISTANT_PERSONAS.find((p) => p.id === personaId) || ASSISTANT_PERSONAS[0];

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isStreaming]);

  const sendMessage = async (promptText?: string) => {
    const text = (promptText ?? input).trim();
    if (!text || isStreaming) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const assistantMsgId = `m-${Date.now() + 1}`;
    const placeholderMsg: ChatMessage = {
      id: assistantMsgId,
      role: 'model',
      text: '',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextHistory = [...messages, userMsg];
    setMessages([...nextHistory, placeholderMsg]);
    if (!promptText) setInput('');
    setIsStreaming(true);

    try {
      const response = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: messages.map((m) => ({ role: m.role, text: m.text })),
          personaId,
          tasksContext: tasks.map((t) => ({
            title: t.title,
            priority: t.priority,
            completed: t.completed,
          })),
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error(`Request failed (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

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
            text?: string;
            error?: string;
          };
          if (payload.type === 'delta' && payload.text) {
            accumulated += payload.text;
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantMsgId ? { ...m, text: accumulated } : m))
            );
          } else if (payload.type === 'error') {
            throw new Error(payload.error || 'Assistant streaming error');
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to reach assistant.';
      setError(msg);
      setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId || m.text.length > 0));
    } finally {
      setIsStreaming(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleSave = (id: string, text: string) => {
    const firstLine = text.split('\n').find((l) => l.trim().length > 0) || 'Assistant Briefing';
    const cleanTitle = firstLine.replace(/^#+\s*/, '').slice(0, 72);
    onSaveToLibrary(cleanTitle, text, 'Assistant Brief');
    setSavedId(id);
    setTimeout(() => setSavedId(null), 1800);
  };

  const handleAddTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    onAddTask(newTaskTitle.trim(), 'medium');
    setNewTaskTitle('');
  };

  const handlePrioritizeTasks = async () => {
    const openTasks = tasks.filter((t) => !t.completed);
    if (openTasks.length === 0) return;

    setIsPrioritizing(true);
    setTaskError(null);
    try {
      const response = await fetch('/api/assistant/prioritize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tasks: openTasks }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not prioritize tasks.');
      }
      if (data.focusSummary) setFocusSummary(data.focusSummary);
      if (Array.isArray(data.orderedTasks)) {
        onReorderTasks(data.orderedTasks);
      }
    } catch (err) {
      setTaskError(err instanceof Error ? err.message : 'Prioritization failed.');
    } finally {
      setIsPrioritizing(false);
    }
  };

  const openTaskCount = tasks.filter((t) => !t.completed).length;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Main Assistant Conversation Column */}
      <section className="flex flex-col rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-8">
        {/* Persona Selector Header */}
        <div className="border-b border-slate-200 p-4 sm:p-5 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50">
                Personal Assistant
              </h1>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {activePersona.role} · {activePersona.description}
              </p>
            </div>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setError(null);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>New Thread</span>
              </button>
            )}
          </div>

          <div
            className="mt-4 flex gap-1.5 overflow-x-auto pb-1"
            role="tablist"
            aria-label="Assistant mode"
          >
            {ASSISTANT_PERSONAS.map((persona) => {
              const active = persona.id === personaId;
              return (
                <button
                  key={persona.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPersonaId(persona.id)}
                  className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {persona.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Message Feed */}
        <div className="flex-1 min-h-[360px] max-h-[58vh] overflow-y-auto p-4 sm:p-6 space-y-5">
          {messages.length === 0 ? (
            <div className="py-4">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Suggested prompts for {activePersona.name}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Your open tasks are automatically shared as context so briefings stay grounded.
              </p>
              <div className="mt-4 grid grid-cols-1 gap-2.5">
                {activePersona.starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-left text-sm text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/40 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300 dark:hover:border-blue-800 dark:hover:bg-blue-950/30 dark:hover:text-slate-100"
                  >
                    <span>{prompt}</span>
                    <ArrowUp className="h-4 w-4 shrink-0 rotate-45 text-slate-400" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div className="mb-1 flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500">
                  <span>{msg.role === 'user' ? 'You' : activePersona.name}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{msg.timestamp}</span>
                </div>
                {msg.role === 'user' ? (
                  <div className="max-w-[88%] sm:max-w-[78%] rounded-2xl bg-slate-900 px-4 py-3 text-sm leading-relaxed text-white dark:bg-blue-600">
                    {msg.text}
                  </div>
                ) : (
                  <div className="w-full rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-950/50">
                    {msg.text ? (
                      <MarkdownView content={msg.text} />
                    ) : (
                      <div className="space-y-2 py-1">
                        <div className="h-3.5 w-3/4 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                        <div className="h-3.5 w-1/2 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                      </div>
                    )}
                    {msg.text && !isStreaming && (
                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.text)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                        >
                          {copiedId === msg.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSave(msg.id, msg.text)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                        >
                          {savedId === msg.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <BookmarkPlus className="h-3.5 w-3.5" />
                          )}
                          <span>{savedId === msg.id ? 'Saved' : 'Save to Library'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSendToStudio(msg.text)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-blue-600 transition-colors hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50"
                        >
                          <Wand2 className="h-3.5 w-3.5" />
                          <span>Expand in Studio</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
          <div ref={scrollEndRef} />
        </div>

        {error && (
          <div
            role="alert"
            className="mx-4 mb-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
          >
            {error}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="border-t border-slate-200 p-3 sm:p-4 dark:border-slate-800"
        >
          <div className="flex items-end gap-2.5">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder={`Ask ${activePersona.name} to plan, draft, or summarize...`}
              aria-label="Message assistant"
              className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={!input.trim() || isStreaming}
              aria-label="Send message"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </div>
        </form>
      </section>

      {/* Right Rail: Daily Task Queue & AI Prioritizer */}
      <aside className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Daily Priorities
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono">
              {openTaskCount} open · {tasks.length - openTaskCount} done
            </p>
          </div>
          <button
            type="button"
            onClick={handlePrioritizeTasks}
            disabled={isPrioritizing || openTaskCount === 0}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-blue-700 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <span>{isPrioritizing ? 'Sorting...' : 'AI Prioritize'}</span>
          </button>
        </div>

        {focusSummary && (
          <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-xs leading-relaxed text-slate-700 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-slate-200">
            <span className="font-semibold text-blue-700 dark:text-blue-300">Focus Plan: </span>
            {focusSummary}
          </div>
        )}

        {taskError && (
          <p className="mt-3 text-xs text-red-600 dark:text-red-400" role="alert">
            {taskError}
          </p>
        )}

        <form onSubmit={handleAddTaskSubmit} className="mt-4 flex gap-2">
          <input
            type="text"
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            placeholder="Add a priority task..."
            aria-label="New task title"
            className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <button
            type="submit"
            aria-label="Add task"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-slate-900 text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
          >
            <Plus className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
          {tasks.length === 0 ? (
            <div className="py-8 text-center">
              <ListChecks className="mx-auto h-6 w-6 text-slate-300 dark:text-slate-600" />
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                No tasks yet. Add one above to feed context to your assistant.
              </p>
            </div>
          ) : (
            tasks.map((task) => (
              <div key={task.id} className="flex items-start gap-3 py-3">
                <button
                  type="button"
                  onClick={() => onToggleTask(task.id)}
                  aria-label={task.completed ? `Mark "${task.title}" incomplete` : `Complete "${task.title}"`}
                  className="mt-0.5 flex h-6 w-6 min-h-[24px] shrink-0 items-center justify-center rounded-md border border-slate-300 transition-colors hover:border-blue-600 dark:border-slate-600"
                >
                  {task.completed && <Check className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />}
                </button>
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-sm leading-snug ${
                      task.completed
                        ? 'text-slate-400 line-through dark:text-slate-500'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {task.title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <span
                      className={
                        task.priority === 'high'
                          ? 'font-semibold text-red-600 dark:text-red-400'
                          : task.priority === 'medium'
                          ? 'font-medium text-amber-700 dark:text-amber-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }
                    >
                      {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} priority
                    </span>
                    {task.dueLabel && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{task.dueLabel}</span>
                      </>
                    )}
                  </div>
                  {task.rationale && !task.completed && (
                    <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {task.rationale}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteTask(task.id)}
                  aria-label={`Delete task ${task.title}`}
                  className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800 dark:hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
};
