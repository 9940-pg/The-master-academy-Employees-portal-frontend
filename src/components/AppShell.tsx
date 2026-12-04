import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ChevronDown,
  Command,
  Download,
  FileText,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  PlusCircle,
  Settings,
  Sun,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, subscribeServerWaking } from '../lib/api';
import { formatRelativeTime } from '../lib/time';
import { formatRoleLabel } from '../lib/person';
import { BrandLogo } from './BrandLogo';
import { StatusPill } from './StatusPill';
import { GlobalSearch } from './GlobalSearch';
import { UserAvatar } from './UserAvatar';
import { CommandPalette } from './CommandPalette';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  link?: string | null;
  readAt?: string | null;
  createdAt: string;
}

function getRouteMeta(pathname: string, role?: string): { title: string; parent?: string } {
  if (pathname === '/dashboard') {
    if (role === 'ADMIN') return { title: 'Admin Dashboard', parent: 'Portal' };
    if (role === 'EMPLOYEE') return { title: 'Staff Dashboard', parent: 'Portal' };
    if (role === 'STUDENT') return { title: 'Student Home', parent: 'Portal' };
    return { title: 'My Dashboard', parent: 'Portal' };
  }
  if (pathname.startsWith('/trainers/')) return { title: 'Trainer Detail', parent: 'Trainers' };
  if (pathname === '/trainers') return { title: 'Trainers', parent: 'People' };
  if (pathname === '/employees/new') return { title: 'Add Employee', parent: 'Employees' };
  if (pathname.startsWith('/employees/')) return { title: 'Employee Detail', parent: 'Employees' };
  if (pathname === '/employees') return { title: 'Employees', parent: 'People' };
  if (pathname === '/deleted-users') return { title: 'Recently Deleted', parent: 'People' };
  if (pathname.startsWith('/students/')) return { title: 'Student Detail', parent: 'Students' };
  if (pathname === '/students') return { title: 'Students', parent: 'People' };
  if (pathname === '/trainer-directory') return { title: 'Trainers', parent: 'Faculty' };
  if (pathname === '/batches') return { title: 'Batches', parent: 'Academics' };
  if (pathname.startsWith('/batches/')) return { title: 'Batch Detail', parent: 'Batches' };
  if (pathname === '/schedule') return { title: 'Schedule', parent: 'Academics' };
  if (pathname === '/sessions') return { title: 'Sessions', parent: 'Academics' };
  if (pathname === '/curriculum') return { title: 'Curriculum', parent: 'Academics' };
  if (pathname === '/notices') return { title: 'Notice Board', parent: 'Campus' };
  if (pathname === '/materials') return { title: 'Study Material', parent: 'Campus' };
  if (pathname === '/my-classes') return { title: 'My Classes', parent: 'Learning' };
  if (pathname === '/add-session') return { title: 'Add Session', parent: 'Teaching' };
  if (pathname === '/profile') return { title: 'My Profile', parent: 'Account' };
  if (pathname === '/settings') return { title: 'Settings', parent: 'Account' };
  if (pathname === '/notifications') return { title: 'Notifications', parent: 'Updates' };
  if (pathname === '/activity') return { title: 'Activity Log', parent: 'Admin' };
  return { title: 'The Master Academy', parent: 'Portal' };
}

function formatBadgeCount(n: number): string {
  return n > 99 ? '99+' : String(n);
}

export function AppShell() {
  const { user, logout, theme, toggleTheme, broadcastSync } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [serverWaking, setServerWaking] = useState(false);
  const [sessionWarning, setSessionWarning] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  const bellRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const prevSectionRef = useRef<string>(location.pathname.split('/')[1] || '');

  const role = user?.role;
  const isAdmin = role === 'ADMIN';
  const isEmployee = role === 'EMPLOYEE';
  const isStudent = role === 'STUDENT';
  const isMainTrainer = role === 'MAIN_TRAINER';

  const navItems =
    isAdmin || isEmployee
      ? [
          { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/trainers', label: 'Trainers', icon: Users },
          { to: '/employees', label: 'Employees', icon: UserPlus },
          { to: '/students', label: 'Students', icon: UserCheck },
          { to: '/batches', label: 'Batches', icon: Layers },
          { to: '/schedule', label: 'Schedule', icon: CalendarDays },
          { to: '/sessions', label: 'Sessions', icon: CalendarCheck },
          { to: '/curriculum', label: 'Curriculum', icon: BookOpen },
          { to: '/notices', label: 'Notices', icon: Megaphone },
          { to: '/materials', label: 'Study Material', icon: FileText },
          ...(isAdmin
            ? [{ to: '/deleted-users', label: 'Recently Deleted', icon: Trash2 }]
            : []),
          { to: '/activity', label: 'Activity Log', icon: Activity },
          { to: '/notifications', label: 'Notifications', icon: Bell, showBadge: true },
          { to: '/settings', label: 'Settings', icon: Settings },
        ]
      : isStudent
        ? [
            { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
            { to: '/my-classes', label: 'My Classes', icon: GraduationCap },
            { to: '/notices', label: 'Notice Board', icon: Megaphone },
            { to: '/materials', label: 'Study Material', icon: FileText },
            { to: '/trainer-directory', label: 'Trainers', icon: Users },
            { to: '/profile', label: 'My Profile', icon: User },
            { to: '/notifications', label: 'Notifications', icon: Bell, showBadge: true },
          ]
        : [
            { to: '/dashboard', label: 'My Dashboard', icon: LayoutDashboard },
            { to: '/my-classes', label: 'My Classes', icon: GraduationCap },
            { to: '/schedule', label: 'Schedule', icon: CalendarDays },
            { to: '/add-session', label: 'Add Session', icon: PlusCircle },
            { to: '/students', label: 'Students', icon: UserCheck },
            ...(isMainTrainer ? [{ to: '/sessions', label: 'All Sessions', icon: CalendarCheck }] : []),
            { to: '/curriculum', label: 'Curriculum', icon: BookOpen },
            { to: '/notices', label: 'Notice Board', icon: Megaphone },
            { to: '/materials', label: 'Study Material', icon: FileText },
            { to: '/profile', label: 'My Profile', icon: User },
            { to: '/notifications', label: 'Notifications', icon: Bell, showBadge: true },
            { to: '/settings', label: 'Settings', icon: Settings },
          ];

  const { data: unreadData } = useQuery({
    queryKey: ['unread-count'],
    queryFn: () => apiFetch<{ unreadCount: number }>('/notifications/unread-count'),
    refetchInterval: 30_000,
  });

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: () =>
      apiFetch<{ notifications: NotificationItem[]; unreadCount: number }>('/notifications'),
    refetchInterval: 30_000,
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ unreadCount: number }>(`/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: (res) => {
      if (typeof res?.unreadCount === 'number') {
        queryClient.setQueryData(['unread-count'], { unreadCount: res.unreadCount });
      }
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['unread-count'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      broadcastSync('notifications:changed', { unreadCount: res?.unreadCount });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => apiFetch<{ unreadCount: number }>('/notifications/read-all', { method: 'PATCH' }),
    onSuccess: () => {
      queryClient.setQueryData(['unread-count'], { unreadCount: 0 });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      broadcastSync('notifications:changed', { unreadCount: 0 });
    },
  });

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onInstall = (e: any) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onInstall);
    const unsubWaking = subscribeServerWaking(setServerWaking);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onInstall);
      unsubWaking();
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen && !bellOpen && !userMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setBellOpen(false);
        setUserMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen, bellOpen, userMenuOpen]);

  // Session idle warning after 12 minutes of inactivity
  useEffect(() => {
    let warnTimer: ReturnType<typeof setTimeout>;
    const resetIdle = () => {
      setSessionWarning(false);
      clearTimeout(warnTimer);
      warnTimer = setTimeout(() => setSessionWarning(true), 12 * 60 * 1000);
    };
    resetIdle();
    const events = ['mousemove', 'keydown', 'click'];
    events.forEach((ev) => window.addEventListener(ev, resetIdle, { passive: true }));
    return () => {
      clearTimeout(warnTimer);
      events.forEach((ev) => window.removeEventListener(ev, resetIdle));
    };
  }, [user?.id]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const unreadCount = unreadData?.unreadCount ?? notifData?.unreadCount ?? 0;
  const recentNotifications = (notifData?.notifications ?? []).slice(0, 5);
  const roleLabel = user?.designation || formatRoleLabel(user?.role);
  const meta = getRouteMeta(location.pathname, user?.role);

  useEffect(() => {
    const section = location.pathname.split('/')[1] || '';
    if (section !== prevSectionRef.current) {
      prevSectionRef.current = section;
      mainRef.current?.scrollTo({ top: 0 });
    }
  }, [location.pathname]);

  useEffect(() => {
    const prefix = unreadCount > 0 ? `(${formatBadgeCount(unreadCount)}) ` : '';
    document.title =
      meta.title === 'The Master Academy'
        ? `${prefix}The Master Academy | Staff & Student Portal`
        : `${prefix}${meta.title} | The Master Academy`;
  }, [meta.title, unreadCount]);

  const handleLogout = async () => {
    setUserMenuOpen(false);
    await logout();
    navigate('/login');
  };

  const renderSidebar = (isMobile: boolean) => {
    const collapsed = !isMobile && sidebarCollapsed;
    return (
      <div className="flex flex-col h-full px-3 py-5">
        <div className="px-2 mb-5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="min-h-[44px] min-w-[44px] inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-academy-accent rounded-lg"
            aria-label="Go to Dashboard"
          >
            <BrandLogo size={isMobile ? 'mobile' : 'sm'} collapsed={collapsed} />
          </button>

          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="text-academy-muted hover:text-academy-text min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl hover:bg-white/[0.05] transition-colors"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-academy-accent hover:bg-white/[0.05] transition-colors shrink-0"
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  collapsed ? '-rotate-90' : 'rotate-90'
                }`}
              />
            </button>
          )}
        </div>

        <nav className="flex-1 space-y-1" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `group relative flex items-center ${
                    collapsed ? 'justify-center px-2' : 'justify-between px-3.5'
                  } ${
                    isMobile ? 'min-h-[44px] py-2.5' : 'py-2.5'
                  } rounded-xl text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academy-accent ${
                    isActive
                      ? 'academy-sidebar-active'
                      : 'text-academy-muted hover:text-academy-text hover:bg-white/[0.04]'
                  }`
                }
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>

                {item.showBadge && unreadCount > 0 && (
                  <span
                    className={`${
                      collapsed
                        ? 'absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-academy-primaryEnd'
                        : 'min-w-[20px] h-5 px-1.5 rounded-full bg-academy-pill-purpleBg text-academy-accent text-[11px] font-bold flex items-center justify-center'
                    }`}
                  >
                    {!collapsed && formatBadgeCount(unreadCount)}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="pt-4 mt-4 border-t border-academy-border/60">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              navigate('/profile');
            }}
            title={collapsed ? `${user?.name} (${roleLabel})` : 'Open My Profile'}
            className={`w-full flex items-center ${
              collapsed ? 'justify-center p-1.5' : 'gap-2.5 px-2.5 py-2'
            } rounded-xl hover:bg-white/[0.04] transition-colors text-left`}
          >
            <UserAvatar name={user?.name || 'User'} photoUrl={user?.photoUrl} size="sm" />
            {!collapsed && (
              <div className="min-w-0 leading-tight">
                <p className="text-xs font-semibold text-academy-text truncate">{user?.name}</p>
                <p className="text-[11px] text-academy-muted truncate">{roleLabel}</p>
              </div>
            )}
          </button>

          {isMobile && (
            <button
              type="button"
              onClick={handleLogout}
              className="mt-2 w-full min-h-[44px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-red-400 hover:bg-red-500/10"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign out</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="h-[100dvh] flex overflow-hidden academy-page-bg text-academy-text">
      <CommandPalette />

      <aside
        className={`hidden lg:flex lg:flex-col shrink-0 h-full overflow-y-auto bg-academy-sidebar border-r border-academy-border transition-all duration-200 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[230px]'
        }`}
      >
        {renderSidebar(false)}
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-drawer lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="relative w-[260px] max-w-[85vw] h-[100dvh] bg-academy-sidebar border-r border-academy-border z-10 overflow-y-auto pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
          >
            {renderSidebar(true)}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {!isOnline && (
          <div className="shrink-0 bg-red-600/90 text-white px-4 py-1.5 text-xs font-medium flex items-center justify-center gap-2">
            <WifiOff className="w-3.5 h-3.5" />
            <span>You are offline. Changes will sync once your connection is restored.</span>
          </div>
        )}

        {serverWaking && (
          <div className="shrink-0 bg-amber-500/20 border-b border-amber-400/30 text-amber-200 px-4 py-1.5 text-xs font-medium text-center">
            Server is waking up from free-tier sleep... retrying automatically.
          </div>
        )}

        {sessionWarning && (
          <div className="shrink-0 bg-academy-pill-amberBg border-b border-amber-500/30 text-academy-pill-amberText px-4 py-1.5 text-xs flex items-center justify-center gap-3">
            <span>You have been idle — session expires soon for security.</span>
            <button
              type="button"
              onClick={async () => {
                await apiFetch('/auth/refresh', { method: 'POST' }, false).catch(() => {});
                setSessionWarning(false);
              }}
              className="underline font-semibold min-h-[44px] sm:min-h-0 inline-flex items-center"
            >
              Stay signed in
            </button>
          </div>
        )}

        {user?.isDemo && (
          <div className="shrink-0 bg-academy-pill-purpleBg/90 border-b border-academy-border px-4 sm:px-8 py-1.5 text-xs flex flex-wrap items-center justify-between gap-2 text-academy-accent">
            <span>
              Demo mode active — sample Master Academy MySQL records are loaded for testing.
            </span>
            {isAdmin && (
              <button
                type="button"
                onClick={() => navigate('/settings')}
                className="font-semibold underline hover:text-academy-text min-h-[44px] sm:min-h-0 inline-flex items-center"
              >
                Manage demo data →
              </button>
            )}
          </div>
        )}

        <header className="relative shrink-0 z-header backdrop-blur-md bg-academy-bg/85 border-b border-academy-border/50 px-4 sm:px-8 py-2.5 sm:py-3 pt-[calc(0.625rem+env(safe-area-inset-top))]">
          <div className="max-w-[1320px] mx-auto flex items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-academy-border bg-academy-sidebar text-academy-text shrink-0"
                aria-label="Open navigation menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              <nav aria-label="Breadcrumb" className="hidden xl:flex items-center gap-1.5 text-xs text-academy-muted mr-2 shrink-0">
                {meta.parent && (
                  <>
                    <span>{meta.parent}</span>
                    <span>/</span>
                  </>
                )}
                <span className="text-academy-text font-semibold">{meta.title}</span>
              </nav>

              <GlobalSearch />

              <button
                type="button"
                onClick={() =>
                  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
                }
                title="Command palette (Ctrl+K)"
                className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-academy-border bg-academy-sidebar px-3 h-[44px] text-xs text-academy-muted hover:text-academy-text hover:border-academy-primary transition-colors shrink-0"
              >
                <Command className="w-3.5 h-3.5 text-academy-accent" />
                <span>Ctrl+K</span>
              </button>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {installPrompt && (
                <button
                  type="button"
                  onClick={async () => {
                    installPrompt.prompt();
                    await installPrompt.userChoice;
                    setInstallPrompt(null);
                  }}
                  title="Install Master Academy app"
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-academy-border bg-academy-sidebar px-3 h-[44px] text-xs font-semibold text-academy-accent hover:border-academy-primary transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Install</span>
                </button>
              )}

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-academy-sidebar border border-academy-border flex items-center justify-center text-academy-text hover:border-academy-primary transition-colors"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4 text-academy-accent" /> : <Moon className="w-4 h-4 text-academy-accent" />}
              </button>

              <div className="relative" ref={bellRef}>
                <button
                  type="button"
                  onClick={() => setBellOpen((o) => !o)}
                  aria-label="Notifications"
                  className="relative min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-academy-sidebar border border-academy-border flex items-center justify-center text-academy-text hover:border-academy-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academy-accent"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-r from-academy-violet to-academy-violetEnd text-white text-[10px] font-bold flex items-center justify-center shadow-glowSm pointer-events-none">
                      {formatBadgeCount(unreadCount)}
                    </span>
                  )}
                </button>

                {bellOpen && (
                  <div
                    role="dialog"
                    aria-label="Notifications"
                    className="fixed inset-x-3 top-[calc(100%+8px)] sm:inset-x-auto sm:top-full sm:mt-2 sm:absolute sm:right-0 sm:w-80 max-h-[min(420px,calc(100dvh-7rem))] overflow-y-auto academy-card p-4 z-popover shadow-2xl"
                  >
                    <div className="flex items-center justify-between mb-3 gap-2">
                      <span className="text-sm font-bold text-academy-text">Notifications</span>
                      <div className="flex items-center gap-2">
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={() => markAllReadMutation.mutate()}
                            className="text-xs font-semibold text-academy-muted hover:text-academy-accent min-h-[44px] sm:min-h-[36px] px-2"
                          >
                            Mark all read
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setBellOpen(false);
                            navigate('/notifications');
                          }}
                          className="text-xs text-academy-accent hover:underline min-h-[44px] sm:min-h-[36px] px-2"
                        >
                          View all
                        </button>
                      </div>
                    </div>

                    {recentNotifications.length === 0 ? (
                      <p className="text-xs text-academy-muted py-4 text-center">
                        No notifications yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {recentNotifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              if (!n.readAt) markReadMutation.mutate(n.id);
                              setBellOpen(false);
                              navigate(n.link || '/notifications');
                            }}
                            className="w-full text-left rounded-xl p-2.5 hover:bg-white/5 transition-colors border border-transparent hover:border-academy-border"
                          >
                            <div className="flex items-center gap-2">
                              {!n.readAt && <StatusPill label="New" variant="purple" />}
                              <span className="text-xs font-semibold text-academy-text truncate">
                                {n.message}
                              </span>
                            </div>
                            <p className="text-[11px] text-academy-muted mt-1">
                              {formatRelativeTime(n.createdAt)}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((o) => !o)}
                  aria-label="Account menu"
                  aria-expanded={userMenuOpen}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center gap-2.5 text-left group rounded-full px-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academy-accent"
                >
                  <UserAvatar name={user?.name || 'User'} photoUrl={user?.photoUrl} size="md" />
                  <div className="hidden sm:block leading-tight">
                    <div className="text-[13px] font-semibold text-academy-text group-hover:text-academy-accent transition-colors">
                      {user?.name}
                    </div>
                    <div className="text-[11px] text-academy-muted">{roleLabel}</div>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-academy-accent transition-transform duration-150 ${
                      userMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {userMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Account actions"
                    className="absolute right-0 mt-2 w-52 max-w-[calc(100vw-2rem)] academy-card p-2 z-popover space-y-1 shadow-2xl"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        navigate('/profile');
                      }}
                      className="w-full min-h-[44px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-academy-text hover:bg-white/5"
                    >
                      <User className="w-3.5 h-3.5 text-academy-accent" />
                      <span>My Profile</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        navigate('/settings');
                      }}
                      className="w-full min-h-[44px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-academy-text hover:bg-white/5"
                    >
                      <Settings className="w-3.5 h-3.5 text-academy-accent" />
                      <span>Settings</span>
                    </button>
                    <div className="border-t border-academy-border/60 my-1" />
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full min-h-[44px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-red-400 hover:bg-red-500/10"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign out</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main
          ref={mainRef}
          className="flex-1 min-w-0 overflow-y-auto px-4 sm:px-8 py-4 sm:py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
        >
          <div className="max-w-[1320px] mx-auto space-y-8">
            <div key={location.pathname.split('/')[1] || 'root'} className="academy-page-enter">
              <Outlet />
            </div>

            <footer className="pt-4 border-t border-academy-border/40 text-xs text-academy-muted">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-2">
                <span>
                  The Master Academy · {isStudent ? 'Student Portal' : 'Staff Portal'} · All times in
                  IST (Asia/Kolkata)
                </span>
                <a
                  href="mailto:admin@themasteracademy.com?subject=Master%20Academy%20Portal%20Support"
                  className="text-academy-accent hover:underline"
                >
                  Need help? Contact admin
                </a>
              </div>
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
}
