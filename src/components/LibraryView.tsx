import React, { useMemo, useState } from 'react';
import {
  Archive,
  Check,
  Copy,
  Download,
  Search,
  Trash2,
  Wand2,
} from 'lucide-react';
import { LibraryItem } from '../types/app';
import { MarkdownView } from './MarkdownView';

interface LibraryViewProps {
  items: LibraryItem[];
  onDeleteItem: (id: string) => void;
  onReopenInStudio: (topicOrDraft: string) => void;
  onGoToStudio: () => void;
}

type CategoryFilter = 'All' | 'Content Pack' | 'Study Notes' | 'Assistant Brief' | 'Workflow Output';

export const LibraryView: React.FC<LibraryViewProps> = ({
  items,
  onDeleteItem,
  onReopenInStudio,
  onGoToStudio,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<CategoryFilter>('All');
  const [selectedId, setSelectedId] = useState<string | null>(items[0]?.id ?? null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchesCat = filter === 'All' || item.category === filter;
      const matchesQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        item.formatLabel.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [items, search, filter]);

  const activeItem =
    filteredItems.find((i) => i.id === selectedId) || filteredItems[0] || null;

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleDownload = (item: LibraryItem) => {
    const blob = new Blob([`# ${item.title}\n\n${item.content}`], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48) || 'malawi-ai-item'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header & Filter Bar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Saved Library
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono">
            {items.length} saved items · Offline accessible
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search archive..."
              aria-label="Search saved library"
              className="min-h-[42px] w-full sm:w-56 rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="flex gap-1 overflow-x-auto pb-1 sm:pb-0">
            {(['All', 'Content Pack', 'Study Notes', 'Assistant Brief', 'Workflow Output'] as CategoryFilter[]).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilter(cat)}
                  className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    filter === cat
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {cat}
                </button>
              )
            )}
          </div>
        </div>
      </div>

      {/* Empty State */}
      {items.length === 0 ? (
        <div className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            <Archive className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
            Your library is empty
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
            Save briefings from Personal Assistant, drafts from Content Studio, or pipeline runs to
            keep them stored offline on your device.
          </p>
          <button
            type="button"
            onClick={onGoToStudio}
            className="mt-5 min-h-[44px] rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
          >
            Open Content Studio
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            No saved items match your current search or filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* List Pane */}
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
            {filteredItems.map((item) => {
              const selected = activeItem?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full p-4 text-left transition-colors first:rounded-t-2xl last:rounded-b-2xl ${
                    selected
                      ? 'bg-blue-50/70 dark:bg-blue-950/30'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                    {item.title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.formatLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{item.wordCount} words</span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {item.content.replace(/[#*`>]/g, '').slice(0, 130)}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Reader Pane */}
          {activeItem && (
            <article className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-6 dark:border-slate-800">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  <span>{activeItem.category}</span>
                  <span aria-hidden="true" className="mx-1.5">
                    ·
                  </span>
                  <span className="font-mono">{activeItem.createdAt}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(activeItem.id, activeItem.content)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {copiedId === activeItem.id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedId === activeItem.id ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(activeItem)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onReopenInStudio(activeItem.content)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/60 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100/70 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    <span>Remix in Studio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteItem(activeItem.id)}
                    aria-label="Delete library item"
                    className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:border-red-200 hover:text-red-600 dark:border-slate-700 dark:hover:border-red-900 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="p-5 sm:p-7">
                <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
                  {activeItem.title}
                </h2>
                {activeItem.subtitle && (
                  <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                    {activeItem.subtitle}
                  </p>
                )}
                <div className="mt-5">
                  <MarkdownView content={activeItem.content} />
                </div>
              </div>
            </article>
          )}
        </div>
      )}
    </div>
  );
};
