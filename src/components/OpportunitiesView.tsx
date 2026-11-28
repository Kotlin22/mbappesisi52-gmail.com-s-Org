import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  ExternalLink,
  Globe,
  GraduationCap,
  MapPin,
  Search,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { OPPORTUNITY_PORTALS } from '../data/opportunities';
import {
  GroundedSourceLink,
  OpportunityCategory,
  OpportunityPortal,
} from '../types/app';
import { MarkdownView } from './MarkdownView';

interface OpportunitiesViewProps {
  onDraftApplication: (brief: string) => void;
  onSaveToLibrary: (title: string, content: string, category: 'Assistant Brief') => void;
}

type FilterOption = 'all' | OpportunityCategory;

const QUICK_SEARCHES: Array<{ label: string; query: string; category: FilterOption }> = [
  {
    label: 'Funded Scholarships for Malawians',
    query: 'Currently open fully funded international scholarships for Malawian students 2026 2027',
    category: 'scholarship',
  },
  {
    label: 'Active Jobs in Malawi',
    query: 'Active NGO UN and corporate job vacancies in Lilongwe Blantyre Malawi',
    category: 'malawi_vacancy',
  },
  {
    label: 'International & Remote Roles',
    query: 'Active international UN African Union and remote job vacancies open globally',
    category: 'international_vacancy',
  },
];

export const OpportunitiesView: React.FC<OpportunitiesViewProps> = ({
  onDraftApplication,
  onSaveToLibrary,
}) => {
  const [filter, setFilter] = useState<FilterOption>('all');
  const [directorySearch, setDirectorySearch] = useState('');

  const [liveQuery, setLiveQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveSummary, setLiveSummary] = useState<string | null>(null);
  const [liveSources, setLiveSources] = useState<GroundedSourceLink[]>([]);
  const [savedLive, setSavedLive] = useState(false);

  const filteredPortals = useMemo(() => {
    const q = directorySearch.trim().toLowerCase();
    return OPPORTUNITY_PORTALS.filter((item) => {
      const matchesCat = filter === 'all' || item.category === filter;
      const matchesText =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.organization.toLowerCase().includes(q) ||
        item.region.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q);
      return matchesCat && matchesText;
    });
  }, [filter, directorySearch]);

  const runLiveSearch = async (queryText?: string, categoryOverride?: FilterOption) => {
    const q = (queryText ?? liveQuery).trim();
    if (!q || isSearching) return;

    if (queryText) setLiveQuery(queryText);
    const cat = categoryOverride ?? filter;

    setIsSearching(true);
    setLiveError(null);
    setSavedLive(false);

    try {
      const response = await fetch('/api/opportunities/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, category: cat }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not complete live opportunity search.');
      }
      setLiveSummary(data.summaryMarkdown || '');
      setLiveSources(Array.isArray(data.sources) ? data.sources : []);
    } catch (err) {
      setLiveError(err instanceof Error ? err.message : 'Live search failed.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSaveLiveResult = () => {
    if (!liveSummary) return;
    const sourcesSection =
      liveSources.length > 0
        ? `\n\n### Verified Links\n${liveSources.map((s) => `- [${s.title}](${s.uri})`).join('\n')}`
        : '';
    onSaveToLibrary(
      `Opportunities: ${liveQuery.slice(0, 54)}`,
      `${liveSummary}${sourcesSection}`,
      'Assistant Brief'
    );
    setSavedLive(true);
  };

  const handleDraftForPortal = (item: OpportunityPortal) => {
    const target = `${item.title} — ${item.organization} (${item.region})`;
    onDraftApplication(target);
  };

  const categoryLabel = (cat: OpportunityCategory) => {
    if (cat === 'scholarship') return 'International Scholarship';
    if (cat === 'malawi_vacancy') return 'Vacancy in Malawi';
    return 'Outside Malawi';
  };

  return (
    <div className="space-y-6">
      {/* Live Web Opportunity Finder (Google Search Grounded) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Scholarships &amp; Vacancies
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Search live opportunities worldwide or browse verified portals in Malawi and abroad
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runLiveSearch();
          }}
          className="mt-4 flex flex-col gap-2.5 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={liveQuery}
              onChange={(e) => setLiveQuery(e.target.value)}
              placeholder="Search live openings (e.g., Public health scholarships UK, Software jobs Lilongwe, Remote UN roles)..."
              aria-label="Live scholarship and vacancy search"
              className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            disabled={!liveQuery.trim() || isSearching}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4" />
            <span>{isSearching ? 'Searching Web...' : 'Find Live Links'}</span>
          </button>
        </form>

        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_SEARCHES.map((qs) => (
            <button
              key={qs.label}
              type="button"
              disabled={isSearching}
              onClick={() => runLiveSearch(qs.query, qs.category)}
              className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700 disabled:opacity-40 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:border-blue-800"
            >
              {qs.label}
            </button>
          ))}
        </div>

        {liveError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
          >
            {liveError}
          </div>
        )}

        {isSearching && (
          <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-5 dark:border-slate-800">
            <div className="h-4 w-1/3 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-3.5 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-3.5 w-5/6 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
          </div>
        )}

        {!isSearching && liveSummary && (
          <div className="mt-5 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Live Grounded Results
              </h2>
              <button
                type="button"
                onClick={handleSaveLiveResult}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {savedLive ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <BookmarkPlus className="h-3.5 w-3.5" />
                )}
                <span>{savedLive ? 'Saved to Library' : 'Save to Library'}</span>
              </button>
            </div>

            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-950/50">
              <MarkdownView content={liveSummary} />
            </div>

            {liveSources.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Direct Verified Links ({liveSources.length})
                </p>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {liveSources.map((src) => (
                    <a
                      key={src.uri}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-blue-600 transition-colors hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-900 dark:text-blue-400 dark:hover:border-blue-800"
                    >
                      <span className="truncate">{src.title}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Curated Official Portals Directory */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
          <div className="flex gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {(
              [
                { id: 'all', label: 'All Portals' },
                { id: 'scholarship', label: 'International Scholarships' },
                { id: 'malawi_vacancy', label: 'Vacancies in Malawi' },
                { id: 'international_vacancy', label: 'Outside Malawi' },
              ] as Array<{ id: FilterOption; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={directorySearch}
              onChange={(e) => setDirectorySearch(e.target.value)}
              placeholder="Filter portals..."
              aria-label="Filter official portals"
              className="min-h-[40px] w-full sm:w-56 rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredPortals.map((item) => {
            const Icon =
              item.category === 'scholarship'
                ? GraduationCap
                : item.category === 'malawi_vacancy'
                ? MapPin
                : Globe;

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <Icon className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                    <span>{categoryLabel(item.category)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{item.region}</span>
                  </div>

                  <h3 className="mt-2.5 text-base font-semibold leading-snug text-slate-900 dark:text-slate-50">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                    {item.organization}
                  </p>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {item.notes}
                  </p>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      Eligibility:{' '}
                    </span>
                    {item.eligibility}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 whitespace-nowrap"
                  >
                    <span>Visit Portal</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDraftForPortal(item)}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-blue-600 transition-colors hover:border-blue-300 hover:bg-blue-50/50 dark:border-slate-700 dark:text-blue-400 dark:hover:border-blue-800 whitespace-nowrap"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    <span>Draft Letter</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
