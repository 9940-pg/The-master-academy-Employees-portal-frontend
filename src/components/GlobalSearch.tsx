import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Bell,
  BookOpen,
  CalendarDays,
  Clock,
  FileText,
  Layers,
  Search,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { HighlightText } from './HighlightText';
import { UserAvatar } from './UserAvatar';

type SearchCategory = 'all' | 'people' | 'batches' | 'classes' | 'notices';

interface SearchResults {
  trainers: Array<{
    id: string;
    name: string;
    displayName?: string;
    email: string | null;
    role: string;
    status: string;
    photoUrl: string | null;
    matchedTerms?: string[];
  }>;
  students?: Array<{
    id: string;
    name: string;
    email?: string;
    displayName: string;
    batchName: string;
    trackName: string;
    matchedTerms?: string[];
  }>;
  batches: Array<{
    id: string;
    name: string;
    courseTitle?: string;
    courseShortName: string;
    trainerName: string;
    matchedTerms?: string[];
  }>;
  classes?: Array<{
    id: string;
    batchId: string;
    batchName: string;
    courseShortName: string;
    topicTitle: string;
    dateIst: string;
    timeRangeIst: string;
    status: string;
    matchedTerms?: string[];
  }>;
  sessions: Array<{
    id: string;
    batchId: string;
    trainerName: string;
    batchName: string;
    topicTitle: string;
    studentsPresent: number;
    dateIst: string;
    matchedTerms?: string[];
  }>;
  topics: Array<{
    id: string;
    title: string;
    durationMinutes: number;
    moduleTitle: string;
    courseId: string;
    courseShortName: string;
    matchedTerms?: string[];
  }>;
  notices?: Array<{
    id: string;
    title: string;
    priority: string;
    createdAtIst: string;
    matchedTerms?: string[];
  }>;
  materials?: Array<{
    id: string;
    title: string;
    kind: string;
    createdAtIst: string;
    matchedTerms?: string[];
  }>;
}

interface FlatActionItem {
  key: string;
  label: string;
  to: string;
  saveTerm?: string;
}

export function GlobalSearch() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [category, setCategory] = useState<SearchCategory>('all');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  const storageKey = `tma_recent_searches_${user?.id || 'anon'}`;
  const isAdmin = user?.role === 'ADMIN';
  const isEmployee = user?.role === 'EMPLOYEE';
  const isMainTrainer = user?.role === 'MAIN_TRAINER';
  const isStudent = user?.role === 'STUDENT';

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) setRecentSearches(JSON.parse(saved));
    } catch {
      setRecentSearches([]);
    }
  }, [storageKey]);

  const saveRecentSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((p) => p !== clean)].slice(0, 5);
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  // Debounce 250ms
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  // Global "/" shortcut & Escape handler
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      const isEditing =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        (e.target as HTMLElement)?.isContentEditable;

      if (e.key === '/' && !isEditing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setOpen(true);
        requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
        inputRef.current?.blur();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  // Close on outside click
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const { data, isFetching } = useQuery({
    queryKey: ['global-search', debouncedQuery, category],
    queryFn: () =>
      apiFetch<SearchResults>(
        `/search?q=${encodeURIComponent(debouncedQuery)}&type=${encodeURIComponent(category)}`,
      ),
    enabled: debouncedQuery.length >= 1,
  });

  const flatItems = useMemo<FlatActionItem[]>(() => {
    if (!debouncedQuery) {
      return recentSearches.map((term) => ({
        key: `recent:${term}`,
        label: term,
        to: '',
        saveTerm: term,
      }));
    }
    if (!data) return [];
    const items: FlatActionItem[] = [];
    for (const t of data.trainers || []) {
      items.push({
        key: `trainer:${t.id}`,
        label: t.displayName || t.name,
        to: isAdmin ? `/employees` : isEmployee ? `/trainers?highlight=${t.id}` : '/curriculum',
        saveTerm: debouncedQuery,
      });
    }
    for (const st of data.students || []) {
      items.push({
        key: `student:${st.id}`,
        label: st.displayName || st.name,
        to: '/students',
        saveTerm: debouncedQuery,
      });
    }
    for (const b of data.batches || []) {
      items.push({
        key: `batch:${b.id}`,
        label: b.name,
        to: `/batches/${b.id}`,
        saveTerm: debouncedQuery,
      });
    }
    for (const c of data.classes || []) {
      items.push({
        key: `class:${c.id}`,
        label: `${c.topicTitle} · ${c.batchName}`,
        to: isStudent ? '/my-classes' : '/schedule',
        saveTerm: debouncedQuery,
      });
    }
    for (const s of data.sessions || []) {
      items.push({
        key: `session:${s.id}`,
        label: `${s.trainerName} · ${s.batchName}`,
        to: isAdmin || isMainTrainer ? `/sessions?highlight=${s.id}` : '/my-classes',
        saveTerm: debouncedQuery,
      });
    }
    for (const tp of data.topics || []) {
      items.push({
        key: `topic:${tp.id}`,
        label: tp.title,
        to: `/curriculum?course=${tp.courseId}`,
        saveTerm: debouncedQuery,
      });
    }
    for (const n of data.notices || []) {
      items.push({
        key: `notice:${n.id}`,
        label: n.title,
        to: '/notices',
        saveTerm: debouncedQuery,
      });
    }
    for (const m of data.materials || []) {
      items.push({
        key: `material:${m.id}`,
        label: m.title,
        to: '/materials',
        saveTerm: debouncedQuery,
      });
    }
    return items;
  }, [data, debouncedQuery, recentSearches, isAdmin, isEmployee, isMainTrainer, isStudent]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [debouncedQuery, open]);

  const navigateItem = (item: FlatActionItem) => {
    if (!item.to && item.saveTerm) {
      setQuery(item.saveTerm);
      setDebouncedQuery(item.saveTerm);
      return;
    }
    if (item.saveTerm) saveRecentSearch(item.saveTerm);
    setOpen(false);
    navigate(item.to);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open) setOpen(true);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatItems.length === 0) return;
      setActiveIndex((i) => (i + 1) % flatItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatItems.length === 0) return;
      setActiveIndex((i) => (i <= 0 ? flatItems.length - 1 : i - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && flatItems[activeIndex]) {
      e.preventDefault();
      navigateItem(flatItems[activeIndex]);
    }
  };

  const hasAnyResults =
    data &&
    ((data.trainers?.length || 0) > 0 ||
      (data.students?.length || 0) > 0 ||
      (data.batches?.length || 0) > 0 ||
      (data.classes?.length || 0) > 0 ||
      (data.sessions?.length || 0) > 0 ||
      (data.topics?.length || 0) > 0 ||
      (data.notices?.length || 0) > 0 ||
      (data.materials?.length || 0) > 0);

  return (
    <div className="relative sm:flex-1 sm:max-w-[380px]" ref={containerRef}>
      {/* Phone trigger (<640px): 44x44 search icon that opens full-screen search */}
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
        }}
        aria-label="Open search"
        className="sm:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full bg-academy-sidebar border border-academy-border text-academy-text hover:border-academy-primary transition-colors"
      >
        <Search className="w-4 h-4 text-academy-accent" />
      </button>

      {/* Desktop / Tablet pill input (>=640px) */}
      <div
        onClick={() => {
          setOpen(true);
          inputRef.current?.focus({ preventScroll: true });
        }}
        className="hidden sm:flex items-center rounded-full bg-[#130f24]/95 border border-academy-border px-4 h-[44px] focus-within:border-academy-primary focus-within:ring-2 focus-within:ring-academy-primary/25 transition-all cursor-text"
      >
        <Search className="w-4 h-4 text-academy-muted shrink-0 mr-2.5" aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          aria-label="Global search"
          onFocus={() => setOpen(true)}
          onKeyDown={handleInputKeyDown}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="Search trainers, batches, sessions"
          className="w-full min-w-0 bg-transparent text-sm text-academy-text placeholder:text-academy-muted focus:outline-none"
        />
        {query ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setQuery('');
              setDebouncedQuery('');
              inputRef.current?.focus({ preventScroll: true });
            }}
            aria-label="Clear search"
            className="text-academy-muted hover:text-academy-text p-1.5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <kbd className="inline-flex items-center justify-center rounded border border-academy-border bg-academy-bg px-1.5 py-0.5 text-[10px] font-semibold text-academy-muted ml-2">
            /
          </kbd>
        )}
      </div>

      {open && (
        <div
          role="listbox"
          aria-label="Search results"
          className="fixed sm:absolute inset-0 sm:inset-auto sm:left-0 sm:right-auto sm:w-[min(440px,calc(100vw-2rem))] sm:mt-2 bg-academy-bg/98 sm:bg-transparent academy-card rounded-none sm:rounded-[20px] p-4 sm:p-3 pt-[calc(1rem+env(safe-area-inset-top))] sm:pt-3 z-modal sm:z-popover h-[100dvh] sm:h-auto sm:max-h-[min(420px,calc(100dvh-6rem))] overflow-y-auto space-y-3"
        >
          {/* Mobile Search Bar inside full-screen phone search */}
          <div className="flex sm:hidden items-center gap-2 pb-3 border-b border-academy-border/60">
            <div className="flex-1 flex items-center rounded-full bg-academy-cardTop border border-academy-border px-3.5 h-[44px]">
              <Search className="w-4 h-4 text-academy-muted shrink-0 mr-2" aria-hidden="true" />
              <input
                type="text"
                value={query}
                aria-label="Search portal"
                onKeyDown={handleInputKeyDown}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search trainers, batches, sessions..."
                className="w-full min-w-0 bg-transparent text-sm text-academy-text placeholder:text-academy-muted focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close search"
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-academy-border text-academy-text shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {debouncedQuery && (
            <div className="flex flex-wrap gap-1.5 pb-1 border-b border-academy-border/50">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'people', label: isStudent ? 'Faculty' : 'People' },
                  { id: 'batches', label: 'Batches' },
                  { id: 'classes', label: 'Classes' },
                  { id: 'notices', label: 'Notices' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    category === tab.id
                      ? 'bg-academy-primary text-white'
                      : 'bg-academy-bg/80 border border-academy-border text-academy-muted hover:text-academy-text'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {!debouncedQuery ? (
            <div>
              <div className="flex items-center justify-between px-2 mb-1.5">
                <span className="text-[11px] font-semibold text-academy-muted uppercase tracking-wider">
                  Recent searches
                </span>
                {recentSearches.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setRecentSearches([]);
                      localStorage.removeItem(storageKey);
                    }}
                    className="text-[11px] text-academy-muted hover:text-academy-accent"
                  >
                    Clear
                  </button>
                )}
              </div>
              {recentSearches.length === 0 ? (
                <p className="text-xs text-academy-muted px-2 py-3">
                  Type to search {isAdmin || isEmployee || isMainTrainer ? 'people, batches, sessions, or curriculum topics' : 'your batches, sessions, or curriculum topics'}.
                </p>
              ) : (
                <div className="space-y-1">
                  {recentSearches.map((term, idx) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        setQuery(term);
                        setDebouncedQuery(term);
                      }}
                      className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-left transition-colors ${
                        activeIndex === idx ? 'bg-academy-primary/20 text-academy-text' : 'text-academy-text hover:bg-white/[0.04]'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5 text-academy-muted" />
                      <span>{term}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : isFetching ? (
            <div className="px-2 py-4 space-y-2 animate-pulse">
              <div className="h-4 w-32 rounded bg-academy-border/50" />
              <div className="h-8 w-full rounded-xl bg-academy-border/30" />
              <div className="h-8 w-full rounded-xl bg-academy-border/30" />
            </div>
          ) : !hasAnyResults ? (
            <p className="text-xs text-academy-muted px-3 py-5 text-center">
              No matching results found for &ldquo;{debouncedQuery}&rdquo;. Try another keyword or
              switch category.
            </p>
          ) : (
            <div className="space-y-3">
              {data!.trainers.length > 0 && (
                <div>
                  <div className="flex items-center justify-between px-2 mb-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-academy-muted uppercase tracking-wider">
                      <Users className="w-3 h-3" />
                      {isStudent ? 'Batch Faculty' : 'Trainers / Employees'}
                    </span>
                    {(isAdmin || isEmployee) && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          navigate(isAdmin ? '/employees' : '/trainers');
                        }}
                        className="inline-flex items-center gap-1 text-[11px] text-academy-accent hover:underline"
                      >
                        View all
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  {data!.trainers.map((t) => {
                    const idx = flatItems.findIndex((fi) => fi.key === `trainer:${t.id}`);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          navigateItem({
                            key: `trainer:${t.id}`,
                            label: t.displayName || t.name,
                            to: isAdmin ? `/employees` : isEmployee ? `/trainers?highlight=${t.id}` : '/curriculum',
                            saveTerm: debouncedQuery,
                          })
                        }
                        className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-xs text-left transition-colors ${
                          activeIndex === idx ? 'bg-academy-primary/20' : 'hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <UserAvatar name={t.name} photoUrl={t.photoUrl} size="xs" />
                          <div className="min-w-0">
                            <p className="font-semibold text-academy-text truncate">
                              <HighlightText
                                text={t.displayName || t.name}
                                query={debouncedQuery}
                                terms={t.matchedTerms}
                              />
                            </p>
                            {t.email && (
                              <p className="text-[11px] text-academy-muted truncate">
                                <HighlightText
                                  text={t.email}
                                  query={debouncedQuery}
                                  terms={t.matchedTerms}
                                />
                              </p>
                            )}
                          </div>
                        </div>
                        <span className="text-[11px] text-academy-muted shrink-0 ml-2">{t.role}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {(data!.students?.length || 0) > 0 && (
                <div>
                  <div className="flex items-center justify-between px-2 mb-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-academy-muted uppercase tracking-wider">
                      <Users className="w-3 h-3" />
                      Students
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        navigate('/students');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-academy-accent hover:underline"
                    >
                      View all
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                  {data!.students!.map((st) => {
                    const idx = flatItems.findIndex((fi) => fi.key === `student:${st.id}`);
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() =>
                          navigateItem({
                            key: `student:${st.id}`,
                            label: st.displayName || st.name,
                            to: '/students',
                            saveTerm: debouncedQuery,
                          })
                        }
                        className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-xs text-left transition-colors ${
                          activeIndex === idx ? 'bg-academy-primary/20' : 'hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-academy-text truncate">
                            <HighlightText
                              text={st.displayName || st.name}
                              query={debouncedQuery}
                              terms={st.matchedTerms}
                            />
                          </p>
                          <p className="text-[11px] text-academy-muted truncate">
                            <HighlightText
                              text={`${st.batchName} · ${st.trackName}${st.email ? ` · ${st.email}` : ''}`}
                              query={debouncedQuery}
                              terms={st.matchedTerms}
                            />
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {data!.batches.length > 0 && (
                <div>
                  <div className="flex items-center justify-between px-2 mb-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-academy-muted uppercase tracking-wider">
                      <Layers className="w-3 h-3" />
                      Batches
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        navigate(isStudent ? '/my-classes' : '/batches');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-academy-accent hover:underline"
                    >
                      View all
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                  {data!.batches.map((b) => {
                    const idx = flatItems.findIndex((fi) => fi.key === `batch:${b.id}`);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() =>
                          navigateItem({
                            key: `batch:${b.id}`,
                            label: b.name,
                            to: `/batches/${b.id}`,
                            saveTerm: debouncedQuery,
                          })
                        }
                        className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-xs text-left transition-colors ${
                          activeIndex === idx ? 'bg-academy-primary/20' : 'hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-academy-text truncate">
                            <HighlightText
                              text={b.name}
                              query={debouncedQuery}
                              terms={b.matchedTerms}
                            />
                          </p>
                          {b.courseTitle && (
                            <p className="text-[11px] text-academy-muted truncate">
                              <HighlightText
                                text={b.courseTitle}
                                query={debouncedQuery}
                                terms={b.matchedTerms}
                              />
                            </p>
                          )}
                        </div>
                        <span className="text-[11px] text-academy-muted shrink-0 ml-2">
                          <HighlightText
                            text={b.trainerName}
                            query={debouncedQuery}
                            terms={b.matchedTerms}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {(data!.classes?.length || 0) > 0 && (
                <div>
                  <div className="flex items-center justify-between px-2 mb-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-academy-muted uppercase tracking-wider">
                      <CalendarDays className="w-3 h-3" />
                      Scheduled Classes
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        navigate(isStudent ? '/my-classes' : '/schedule');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-academy-accent hover:underline"
                    >
                      View all
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                  {data!.classes!.map((c) => {
                    const idx = flatItems.findIndex((fi) => fi.key === `class:${c.id}`);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() =>
                          navigateItem({
                            key: `class:${c.id}`,
                            label: c.topicTitle,
                            to: isStudent ? '/my-classes' : '/schedule',
                            saveTerm: debouncedQuery,
                          })
                        }
                        className={`w-full rounded-xl px-2.5 py-2 text-xs text-left transition-colors ${
                          activeIndex === idx ? 'bg-academy-primary/20' : 'hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-academy-text truncate">
                            <HighlightText
                              text={c.topicTitle}
                              query={debouncedQuery}
                              terms={c.matchedTerms}
                            />
                          </span>
                          <span className="text-[11px] text-academy-muted shrink-0">{c.dateIst}</span>
                        </div>
                        <p className="text-[11px] text-academy-muted truncate mt-0.5">
                          <HighlightText
                            text={`${c.batchName} · ${c.timeRangeIst} · ${c.status}`}
                            query={debouncedQuery}
                            terms={c.matchedTerms}
                          />
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              {data!.sessions.length > 0 && (
                <div>
                  <div className="flex items-center justify-between px-2 mb-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-academy-muted uppercase tracking-wider">
                      <CalendarDays className="w-3 h-3" />
                      Sessions
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        navigate(isAdmin || isMainTrainer ? '/sessions' : '/my-classes');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-academy-accent hover:underline"
                    >
                      View all
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                  {data!.sessions.map((s) => {
                    const idx = flatItems.findIndex((fi) => fi.key === `session:${s.id}`);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() =>
                          navigateItem({
                            key: `session:${s.id}`,
                            label: s.topicTitle,
                            to: isAdmin || isMainTrainer ? `/sessions?highlight=${s.id}` : '/my-classes',
                            saveTerm: debouncedQuery,
                          })
                        }
                        className={`w-full rounded-xl px-2.5 py-2 text-xs text-left transition-colors ${
                          activeIndex === idx ? 'bg-academy-primary/20' : 'hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-academy-text truncate">
                            <HighlightText
                              text={`${s.trainerName} · ${s.batchName}`}
                              query={debouncedQuery}
                              terms={s.matchedTerms}
                            />
                          </span>
                          <span className="text-[11px] text-academy-muted shrink-0">{s.dateIst}</span>
                        </div>
                        <p className="text-[11px] text-academy-muted truncate mt-0.5">
                          <HighlightText
                            text={s.topicTitle}
                            query={debouncedQuery}
                            terms={s.matchedTerms}
                          />{' '}
                          · {s.studentsPresent} present
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              {data!.topics.length > 0 && (
                <div>
                  <div className="flex items-center justify-between px-2 mb-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-academy-muted uppercase tracking-wider">
                      <BookOpen className="w-3 h-3" />
                      Curriculum topics
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        navigate('/curriculum');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-academy-accent hover:underline"
                    >
                      View all
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                  {data!.topics.map((tp) => {
                    const idx = flatItems.findIndex((fi) => fi.key === `topic:${tp.id}`);
                    return (
                      <button
                        key={tp.id}
                        type="button"
                        onClick={() =>
                          navigateItem({
                            key: `topic:${tp.id}`,
                            label: tp.title,
                            to: `/curriculum?course=${tp.courseId}`,
                            saveTerm: debouncedQuery,
                          })
                        }
                        className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-xs text-left transition-colors ${
                          activeIndex === idx ? 'bg-academy-primary/20' : 'hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-academy-text truncate">
                            <HighlightText
                              text={tp.title}
                              query={debouncedQuery}
                              terms={tp.matchedTerms}
                            />
                          </p>
                          <p className="text-[11px] text-academy-muted truncate">
                            <HighlightText
                              text={`${tp.courseShortName} · ${tp.moduleTitle}`}
                              query={debouncedQuery}
                              terms={tp.matchedTerms}
                            />
                          </p>
                        </div>
                        <span className="text-[11px] text-academy-muted shrink-0 ml-2">
                          {tp.durationMinutes} min
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {(data!.notices?.length || 0) > 0 && (
                <div>
                  <div className="flex items-center justify-between px-2 mb-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-academy-muted uppercase tracking-wider">
                      <Bell className="w-3 h-3" />
                      Notices
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        navigate('/notices');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-academy-accent hover:underline"
                    >
                      View all
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                  {data!.notices!.map((n) => {
                    const idx = flatItems.findIndex((fi) => fi.key === `notice:${n.id}`);
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() =>
                          navigateItem({
                            key: `notice:${n.id}`,
                            label: n.title,
                            to: '/notices',
                            saveTerm: debouncedQuery,
                          })
                        }
                        className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-xs text-left transition-colors ${
                          activeIndex === idx ? 'bg-academy-primary/20' : 'hover:bg-white/[0.04]'
                        }`}
                      >
                        <span className="font-semibold text-academy-text truncate">
                          <HighlightText
                            text={n.title}
                            query={debouncedQuery}
                            terms={n.matchedTerms}
                          />
                        </span>
                        <span className="text-[11px] text-academy-muted shrink-0 ml-2">
                          {n.createdAtIst}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {(data!.materials?.length || 0) > 0 && (
                <div>
                  <div className="flex items-center justify-between px-2 mb-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-academy-muted uppercase tracking-wider">
                      <FileText className="w-3 h-3" />
                      Study Material
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        navigate('/materials');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-academy-accent hover:underline"
                    >
                      View all
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                  {data!.materials!.map((m) => {
                    const idx = flatItems.findIndex((fi) => fi.key === `material:${m.id}`);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          navigateItem({
                            key: `material:${m.id}`,
                            label: m.title,
                            to: '/materials',
                            saveTerm: debouncedQuery,
                          })
                        }
                        className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-xs text-left transition-colors ${
                          activeIndex === idx ? 'bg-academy-primary/20' : 'hover:bg-white/[0.04]'
                        }`}
                      >
                        <span className="font-semibold text-academy-text truncate">
                          <HighlightText
                            text={m.title}
                            query={debouncedQuery}
                            terms={m.matchedTerms}
                          />
                        </span>
                        <span className="text-[11px] text-academy-muted shrink-0 ml-2">
                          {m.kind} · {m.createdAtIst}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

