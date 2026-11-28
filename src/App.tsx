import { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  Bot,
  Compass,
  FilePenLine,
  GraduationCap,
  MessageCircle,
  Moon,
  Sun,
} from 'lucide-react';
import { AssistantView } from './components/AssistantView';
import { ContentStudioView } from './components/ContentStudioView';
import { LibraryView } from './components/LibraryView';
import { OpportunitiesView } from './components/OpportunitiesView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { StudyView } from './components/StudyView';
import { INITIAL_TASKS } from './data/presets';
import {
  ActiveTab,
  GeneratedContentPack,
  LibraryItem,
  StudioMode,
  TaskItem,
} from './types/app';

const STORAGE_TASKS_KEY = 'cadence_tasks_v1';
const STORAGE_LIBRARY_KEY = 'cadence_library_v1';
const STORAGE_THEME_KEY = 'cadence_theme_v1';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('assistant');
  const [studioDraftBrief, setStudioDraftBrief] = useState<string>('');
  const [studioInitialMode, setStudioInitialMode] = useState<StudioMode>('content');
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [tasks, setTasks] = useState<TaskItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_TASKS_KEY);
      if (saved) return JSON.parse(saved) as TaskItem[];
    } catch {
      // ignore storage failure
    }
    return INITIAL_TASKS;
  });

  const [library, setLibrary] = useState<LibraryItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_LIBRARY_KEY);
      if (saved) return JSON.parse(saved) as LibraryItem[];
    } catch {
      // ignore storage failure
    }
    return [];
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TASKS_KEY, JSON.stringify(tasks));
    } catch {
      // ignore
    }
  }, [tasks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LIBRARY_KEY, JSON.stringify(library));
    } catch {
      // ignore
    }
  }, [library]);

  const handleToggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
  };

  const handleAddTask = (title: string, priority: TaskItem['priority'] = 'medium') => {
    setTasks((prev) => [
      {
        id: `task-${Date.now()}`,
        title,
        priority,
        completed: false,
      },
      ...prev,
    ]);
  };

  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleReorderTasks = (
    ordered: Array<{ id: string; priority: string; dueLabel: string; rationale: string }>
  ) => {
    setTasks((prev) => {
      const taskMap = new Map(prev.map((t) => [t.id, t]));
      const updatedOpen: TaskItem[] = [];
      for (const item of ordered) {
        const existing = taskMap.get(item.id);
        if (existing && !existing.completed) {
          const normPriority: TaskItem['priority'] =
            item.priority === 'high' || item.priority === 'low' ? item.priority : 'medium';
          updatedOpen.push({
            ...existing,
            priority: normPriority,
            dueLabel: item.dueLabel,
            rationale: item.rationale,
          });
          taskMap.delete(item.id);
        }
      }
      const remaining = Array.from(taskMap.values());
      return [...updatedOpen, ...remaining];
    });
  };

  const saveGenericToLibrary = (
    title: string,
    content: string,
    category: 'Assistant Brief' | 'Workflow Output' | 'Content Pack' | 'Study Notes',
    formatLabel?: string
  ) => {
    const words = content.trim().split(/\s+/).filter(Boolean).length;
    const item: LibraryItem = {
      id: `lib-${Date.now()}`,
      title,
      category,
      formatLabel:
        formatLabel || (category === 'Assistant Brief' ? 'Briefing' : 'Pipeline'),
      content,
      wordCount: words,
      createdAt: new Date().toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    };
    setLibrary((prev) => [item, ...prev]);
  };

  const savePackToLibrary = (pack: GeneratedContentPack, formatLabel: string) => {
    const words = pack.bodyMarkdown.trim().split(/\s+/).filter(Boolean).length;
    const item: LibraryItem = {
      id: `lib-${Date.now()}`,
      title: pack.title,
      subtitle: pack.subtitle,
      category: 'Content Pack',
      formatLabel,
      content: pack.bodyMarkdown,
      headlineVariants: pack.headlineVariants,
      socialTeaser: pack.socialTeaser,
      newsletterBlurb: pack.newsletterBlurb,
      wordCount: words,
      createdAt: new Date().toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    };
    setLibrary((prev) => [item, ...prev]);
  };

  const handleDeleteLibraryItem = (id: string) => {
    setLibrary((prev) => prev.filter((i) => i.id !== id));
  };

  const handleSendToStudio = (brief: string, mode: StudioMode = 'content') => {
    setStudioInitialMode(mode);
    setStudioDraftBrief(brief);
    setActiveTab('studio');
  };

  const consumeStudioBrief = useCallback(() => {
    setStudioDraftBrief('');
  }, []);

  const navItems: Array<{ id: ActiveTab; label: string; mobileLabel: string; icon: typeof Bot }> = [
    { id: 'assistant', label: 'Assistant', mobileLabel: 'Assistant', icon: Bot },
    { id: 'studio', label: 'Content Studio', mobileLabel: 'Studio', icon: FilePenLine },
    { id: 'study', label: 'Study Hub', mobileLabel: 'Study', icon: GraduationCap },
    { id: 'opportunities', label: 'Opportunities', mobileLabel: 'Explore', icon: Compass },
    { id: 'library', label: 'Library', mobileLabel: 'Library', icon: Archive },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Bar Contract: Brand — Nav Links — Primary Action */}
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('assistant')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0"
          >
            Malawi AI
          </button>

          {/* Zone 2: 4 clean single-line text navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-blue-600 underline decoration-2 underline-offset-8 dark:text-blue-400'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            <PWAInstallButton />
          </div>
        </div>
      </header>

      {/* Subtle Workspace Sub-Toolbar for Theme Switch, Help & Context */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 pt-4 sm:px-6">
        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
          {activeTab === 'assistant' && 'Personal Assistant · Briefings & Daily Priorities'}
          {activeTab === 'studio' && 'Content Studio · Drafting, Resume/CV & Automated Pipelines'}
          {activeTab === 'study' && 'Study Hub · Malawi Syllabus (Primary–University) & One-Click Solver'}
          {activeTab === 'opportunities' && 'Opportunities · International Scholarships & Malawi / Global Vacancies'}
          {activeTab === 'library' && 'Library · Offline-Ready Saved Archive'}
        </p>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href="https://wa.me/265993420358?text=Hello%20Malawi%20AI%2C%20I%20need%20help."
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Help on WhatsApp +265993420358"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-800/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/60 whitespace-nowrap shrink-0"
          >
            <MessageCircle className="h-3.5 w-3.5 shrink-0" />
            <span>Help</span>
          </a>

          <button
            type="button"
            onClick={() => setIsDark(!isDark)}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{isDark ? 'Light' : 'Dark'}</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="mx-auto max-w-7xl px-4 pb-24 pt-4 sm:px-6 md:pb-12">
        {activeTab === 'assistant' && (
          <AssistantView
            tasks={tasks}
            onToggleTask={handleToggleTask}
            onAddTask={handleAddTask}
            onDeleteTask={handleDeleteTask}
            onReorderTasks={handleReorderTasks}
            onSaveToLibrary={saveGenericToLibrary}
            onSendToStudio={handleSendToStudio}
          />
        )}

        {activeTab === 'studio' && (
          <ContentStudioView
            initialTopic={studioDraftBrief}
            initialMode={studioInitialMode}
            onConsumeInitialTopic={consumeStudioBrief}
            onSaveToLibrary={savePackToLibrary}
            onSaveCareerToLibrary={saveGenericToLibrary}
          />
        )}

        {activeTab === 'study' && (
          <StudyView onSaveToLibrary={saveGenericToLibrary} />
        )}

        {activeTab === 'opportunities' && (
          <OpportunitiesView
            onDraftApplication={(brief) => handleSendToStudio(brief, 'career')}
            onSaveToLibrary={saveGenericToLibrary}
          />
        )}

        {activeTab === 'library' && (
          <LibraryView
            items={library}
            onDeleteItem={handleDeleteLibraryItem}
            onReopenInStudio={handleSendToStudio}
            onGoToStudio={() => setActiveTab('studio')}
          />
        )}

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span>Malawi AI · Personal Assistant, Content Studio &amp; Study Hub</span>
          <a
            href="https://wa.me/265993420358?text=Hello%20Malawi%20AI%2C%20I%20need%20help."
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-medium text-emerald-700 hover:underline dark:text-emerald-400"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>Help on WhatsApp: +265 993 420 358</span>
          </a>
        </footer>
      </main>

      {/* Mobile Bottom Thumb Navigation Bar (56px height, <9% mobile viewport) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-900/95 pb-safe"
      >
        <div className="grid h-14 grid-cols-5 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-medium tracking-tight">{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
}
