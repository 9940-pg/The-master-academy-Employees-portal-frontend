import { useEffect, useMemo, useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Bell,
  BookOpen,
  CalendarDays,
  FileText,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Megaphone,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  User,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { HighlightText } from './HighlightText';

interface PaletteAction {
  id: string;
  group: string;
  label: string;
  subtitle?: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

export function CommandPalette() {
  const { user, theme, toggleTheme } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 40);
      setActiveIndex(0);
    } else {
      setQuery('');
      setDebounced('');
    }
  }, [open]);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 200);
    return () => clearTimeout(t);
  }, [query]);

  const { data: searchData } = useQuery({
    queryKey: ['cmd-palette-search', debounced],
    queryFn: () =>
      apiFetch<{
        trainers: Array<{
          id: string;
          name: string;
          displayName?: string;
          role: string;
          matchedTerms?: string[];
        }>;
        students?: Array<{
          id: string;
          name: string;
          displayName: string;
          batchName: string;
          matchedTerms?: string[];
        }>;
        batches: Array<{
          id: string;
          name: string;
          courseShortName: string;
          matchedTerms?: string[];
        }>;
        classes?: Array<{
          id: string;
          topicTitle: string;
          batchName: string;
          dateIst: string;
          matchedTerms?: string[];
        }>;
        topics: Array<{
          id: string;
          title: string;
          courseId: string;
          courseShortName: string;
          matchedTerms?: string[];
        }>;
        notices?: Array<{ id: string; title: string; createdAtIst: string; matchedTerms?: string[] }>;
        materials?: Array<{ id: string; title: string; kind: string; matchedTerms?: string[] }>;
      }>(`/search?q=${encodeURIComponent(debounced)}`),
    enabled: open && debounced.length > 0,
  });

  const role = user?.role;
  const isAdmin = role === 'ADMIN';
  const isEmployee = role === 'EMPLOYEE';
  const isStudent = role === 'STUDENT';
  const isTrainer = role === 'TRAINER' || role === 'MAIN_TRAINER';

  const baseActions = useMemo<PaletteAction[]>(() => {
    const go = (to: string) => () => {
      setOpen(false);
      navigate(to);
    };
    const list: PaletteAction[] = [
      {
        id: 'nav-dashboard',
        group: 'Jump to page',
        label: isStudent ? 'Student Home' : 'Dashboard',
        icon: <LayoutDashboard className="w-4 h-4" />,
        onSelect: go('/dashboard'),
      },
    ];

    if (isAdmin || isEmployee) {
      list.push(
        { id: 'nav-emp', group: 'Jump to page', label: 'Employees', icon: <UserPlus className="w-4 h-4" />, onSelect: go('/employees') },
        { id: 'nav-trainers', group: 'Jump to page', label: 'Trainers', icon: <Users className="w-4 h-4" />, onSelect: go('/trainers') },
        { id: 'nav-students', group: 'Jump to page', label: 'Students', icon: <UserCheck className="w-4 h-4" />, onSelect: go('/students') },
        { id: 'nav-batches', group: 'Jump to page', label: 'Batches', icon: <Layers className="w-4 h-4" />, onSelect: go('/batches') },
        { id: 'nav-schedule', group: 'Jump to page', label: 'Class Schedule', icon: <CalendarDays className="w-4 h-4" />, onSelect: go('/schedule') },
        { id: 'nav-activity', group: 'Jump to page', label: 'Activity Log', icon: <Activity className="w-4 h-4" />, onSelect: go('/activity') },
      );
    }

    if (isTrainer) {
      list.push(
        { id: 'nav-my-classes', group: 'Jump to page', label: 'My Classes', icon: <GraduationCap className="w-4 h-4" />, onSelect: go('/my-classes') },
        { id: 'nav-schedule', group: 'Jump to page', label: 'Schedule', icon: <CalendarDays className="w-4 h-4" />, onSelect: go('/schedule') },
        { id: 'nav-students', group: 'Jump to page', label: 'Students (My Track)', icon: <UserCheck className="w-4 h-4" />, onSelect: go('/students') },
      );
    }

    if (isStudent) {
      list.push(
        { id: 'nav-my-classes', group: 'Jump to page', label: 'My Classes', icon: <GraduationCap className="w-4 h-4" />, onSelect: go('/my-classes') },
        { id: 'nav-dir', group: 'Jump to page', label: 'Trainer Directory', icon: <Users className="w-4 h-4" />, onSelect: go('/trainer-directory') },
      );
    }

    list.push(
      { id: 'nav-notices', group: 'Jump to page', label: 'Notice Board', icon: <Megaphone className="w-4 h-4" />, onSelect: go('/notices') },
      { id: 'nav-materials', group: 'Jump to page', label: 'Study Material', icon: <FileText className="w-4 h-4" />, onSelect: go('/materials') },
      { id: 'nav-notif', group: 'Jump to page', label: 'Notifications', icon: <Bell className="w-4 h-4" />, onSelect: go('/notifications') },
      { id: 'nav-profile', group: 'Jump to page', label: 'My Profile', icon: <User className="w-4 h-4" />, onSelect: go('/profile') },
      { id: 'nav-settings', group: 'Jump to page', label: 'Settings', icon: <Settings className="w-4 h-4" />, onSelect: go('/settings') },
    );

    if (isAdmin) {
      list.push(
        { id: 'act-add-emp', group: 'Quick actions', label: 'Add Employee / Trainer', icon: <Plus className="w-4 h-4" />, onSelect: go('/employees/new') },
      );
    }
    if (isAdmin || isTrainer) {
      list.push(
        { id: 'act-add-student', group: 'Quick actions', label: 'Add Student', icon: <Plus className="w-4 h-4" />, onSelect: go('/students?new=1') },
        { id: 'act-sched', group: 'Quick actions', label: 'Schedule Class', icon: <Plus className="w-4 h-4" />, onSelect: go('/schedule?new=1') },
        { id: 'act-notice', group: 'Quick actions', label: 'Post Notice', icon: <Plus className="w-4 h-4" />, onSelect: go('/notices?new=1') },
      );
    }
    if (!isStudent && !isEmployee) {
      list.push({ id: 'act-session', group: 'Quick actions', label: 'Submit Session Attendance', icon: <Plus className="w-4 h-4" />, onSelect: go('/add-session') });
    }

    list.push({
      id: 'act-theme',
      group: 'Preferences',
      label: theme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme',
      icon: theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />,
      onSelect: () => {
        toggleTheme();
        setOpen(false);
      },
    });

    return list;
  }, [isAdmin, isEmployee, isStudent, isTrainer, navigate, theme, toggleTheme]);

  interface PaletteActionWithTerms extends PaletteAction {
    matchedTerms?: string[];
  }

  const items = useMemo<PaletteActionWithTerms[]>(() => {
    const q = query.trim().toLowerCase();
    const filteredBase: PaletteActionWithTerms[] = q
      ? baseActions.filter((a) => a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q))
      : baseActions;

    const results: PaletteActionWithTerms[] = [...filteredBase];
    if (searchData && q) {
      for (const t of searchData.trainers || []) {
        results.push({
          id: `person-${t.id}`,
          group: 'People',
          label: t.displayName || t.name,
          subtitle: t.role,
          matchedTerms: t.matchedTerms,
          icon: <Users className="w-4 h-4" />,
          onSelect: () => {
            setOpen(false);
            navigate(isAdmin || isEmployee ? `/employees` : `/curriculum`);
          },
        });
      }
      for (const st of searchData.students || []) {
        results.push({
          id: `stu-${st.id}`,
          group: 'Students',
          label: st.displayName || st.name,
          subtitle: st.batchName,
          matchedTerms: st.matchedTerms,
          icon: <UserCheck className="w-4 h-4" />,
          onSelect: () => {
            setOpen(false);
            navigate(`/students/${st.id}`);
          },
        });
      }
      for (const b of searchData.batches || []) {
        results.push({
          id: `batch-${b.id}`,
          group: 'Batches',
          label: b.name,
          subtitle: b.courseShortName,
          matchedTerms: b.matchedTerms,
          icon: <Layers className="w-4 h-4" />,
          onSelect: () => {
            setOpen(false);
            navigate(`/batches/${b.id}`);
          },
        });
      }
      for (const c of searchData.classes || []) {
        results.push({
          id: `cls-${c.id}`,
          group: 'Classes',
          label: c.topicTitle,
          subtitle: `${c.batchName} · ${c.dateIst}`,
          matchedTerms: c.matchedTerms,
          icon: <CalendarDays className="w-4 h-4" />,
          onSelect: () => {
            setOpen(false);
            navigate(isStudent ? '/my-classes' : '/schedule');
          },
        });
      }
      for (const tp of searchData.topics || []) {
        results.push({
          id: `tp-${tp.id}`,
          group: 'Curriculum',
          label: tp.title,
          subtitle: tp.courseShortName,
          matchedTerms: tp.matchedTerms,
          icon: <BookOpen className="w-4 h-4" />,
          onSelect: () => {
            setOpen(false);
            navigate(`/curriculum?course=${tp.courseId}`);
          },
        });
      }
      for (const n of searchData.notices || []) {
        results.push({
          id: `nt-${n.id}`,
          group: 'Notices',
          label: n.title,
          subtitle: n.createdAtIst,
          matchedTerms: n.matchedTerms,
          icon: <Bell className="w-4 h-4" />,
          onSelect: () => {
            setOpen(false);
            navigate('/notices');
          },
        });
      }
      for (const m of searchData.materials || []) {
        results.push({
          id: `mat-${m.id}`,
          group: 'Materials',
          label: m.title,
          subtitle: m.kind,
          matchedTerms: m.matchedTerms,
          icon: <FileText className="w-4 h-4" />,
          onSelect: () => {
            setOpen(false);
            navigate('/materials');
          },
        });
      }
    }
    return results.slice(0, 18);
  }, [baseActions, query, searchData, navigate, isAdmin, isEmployee, isStudent]);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-modal bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-[tmaFadeIn_150ms_ease-out]">
          <DialogPrimitive.Content
            aria-label="Command palette"
            onCloseAutoFocus={(e) => e.preventDefault()}
            className="relative w-full sm:max-w-xl max-h-[calc(100dvh-16px)] sm:max-h-[calc(100dvh-32px)] flex flex-col academy-card rounded-b-none rounded-t-[22px] sm:rounded-[20px] overflow-hidden border-academy-primary/50 shadow-2xl focus:outline-none animate-[tmaSheetIn_170ms_ease-out] sm:animate-[tmaModalIn_160ms_ease-out]"
          >
            <DialogPrimitive.Title className="sr-only">Command palette</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">
              Jump to pages, run actions, or search portal records.
            </DialogPrimitive.Description>
            <div className="shrink-0 flex items-center gap-3 px-4 py-3 border-b border-academy-border/70">
              <Search className="w-4 h-4 text-academy-accent shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActiveIndex((i) => (items.length ? (i + 1) % items.length : 0));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActiveIndex((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
                  } else if (e.key === 'Enter' && items[activeIndex]) {
                    e.preventDefault();
                    items[activeIndex].onSelect();
                  }
                }}
                placeholder="Jump to a page, run an action, or search people..."
                className="w-full min-h-[44px] bg-transparent text-sm text-academy-text placeholder:text-academy-muted focus:outline-none"
              />
              <DialogPrimitive.Close
                type="button"
                aria-label="Close command palette"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-academy-muted hover:text-academy-text shrink-0"
              >
                <X className="w-4 h-4" />
              </DialogPrimitive.Close>
            </div>

            <div className="flex-1 min-h-0 max-h-[360px] overflow-y-auto p-2 space-y-1">
              {items.length === 0 ? (
                <p className="text-xs text-academy-muted text-center py-8">
                  No matching results found.
                </p>
              ) : (
                items.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onSelect}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={`w-full min-h-[44px] flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs transition-colors ${
                      idx === activeIndex
                        ? 'bg-academy-primary/20 text-academy-text'
                        : 'text-academy-text/90 hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-academy-accent shrink-0">{item.icon}</span>
                      <div className="min-w-0">
                        <p className="font-semibold truncate">
                          <HighlightText
                            text={item.label}
                            query={debounced}
                            terms={item.matchedTerms}
                          />
                        </p>
                        {item.subtitle && (
                          <p className="text-[11px] text-academy-muted truncate">
                            <HighlightText
                              text={item.subtitle}
                              query={debounced}
                              terms={item.matchedTerms}
                            />
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="text-[10px] uppercase tracking-wider text-academy-muted shrink-0">
                      {item.group}
                    </span>
                  </button>
                ))
              )}
            </div>

            <div className="shrink-0 px-4 py-2 border-t border-academy-border/60 pb-[calc(0.5rem+env(safe-area-inset-bottom))] flex items-center justify-between text-[11px] text-academy-muted">
              <span>Arrows to navigate · Enter to open</span>
              <span>Esc to close</span>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Overlay>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

