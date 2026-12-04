import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import { useToast } from './ToastContext';
import { UserRole } from '../lib/person';

export type { UserRole };

export interface UserSettings {
  emailReminders: boolean;
  newSessionAlerts: boolean;
  soundEnabled: boolean;
  defaultLanding: string;
  timeFormat: '12h' | '24h';
}

export interface AuthTrack {
  id: string;
  name: string;
  slug: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  designation?: string;
  roleLabel?: string;
  displayName?: string;
  status: 'ACTIVE' | 'INACTIVE' | 'PENDING';
  isDemo: boolean;
  photoUrl: string | null;
  bio?: string | null;
  tracks?: AuthTrack[];
  trackId?: string | null;
  batchId?: string | null;
  profileCompletion: number;
  settings: UserSettings;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
  broadcastSync: (event: string, payload?: unknown) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

function playSubtleChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.19);
  } catch {
    // Ignore audio context blocks
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  // Apply theme attribute cleanly per user (dark is default)
  useEffect(() => {
    const key = user ? `tma_theme_${user.id}` : 'tma_theme_guest';
    const saved = localStorage.getItem(key);
    const resolved = saved === 'light' ? 'light' : 'dark';
    setTheme(resolved);
    document.documentElement.setAttribute('data-theme', resolved);
  }, [user]);

  const broadcastSync = useCallback((event: string, payload?: unknown) => {
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel('tma_sync');
        ch.postMessage({ event, payload });
        ch.close();
      }
    } catch {
      // Ignore environments without BroadcastChannel
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      const key = user ? `tma_theme_${user.id}` : 'tma_theme_guest';
      localStorage.setItem(key, next);
      document.documentElement.setAttribute('data-theme', next);
      broadcastSync('theme', { userId: user?.id, theme: next });
      return next;
    });
  }, [user, broadcastSync]);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiFetch<{ user: AuthUser | null }>('/auth/session', {}, false);
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Cross-tab BroadcastChannel listener for notifications, unread counts, theme & logout
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel('tma_sync');
    ch.onmessage = (ev) => {
      const { event, payload } = ev.data || {};
      if (event === 'notifications:changed') {
        if (typeof payload?.unreadCount === 'number') {
          queryClient.setQueryData(['unread-count'], { unreadCount: payload.unreadCount });
        }
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
        queryClient.invalidateQueries({ queryKey: ['unread-count'] });
      } else if (event === 'theme' && payload?.theme) {
        setTheme(payload.theme);
        document.documentElement.setAttribute('data-theme', payload.theme);
      } else if (event === 'auth:logout') {
        setUser(null);
        queryClient.clear();
      }
    };
    return () => ch.close();
  }, [queryClient]);

  // Socket.io connection (uses cookie locally or short-lived socketToken when VITE_SOCKET_URL is cross-origin)
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    let socket: Socket | null = null;

    async function connectSocket() {
      const configuredSocketUrl = import.meta.env?.VITE_SOCKET_URL?.trim();
      const socketUrl = configuredSocketUrl || window.location.origin;
      let authPayload: Record<string, string> | undefined;

      if (configuredSocketUrl) {
        try {
          const tok = await apiFetch<{ socketToken: string }>('/auth/socket-token');
          if (cancelled) return;
          authPayload = { socketToken: tok.socketToken };
        } catch {
          // Will fallback or retry
        }
      }

      if (cancelled) return;
      socket = io(socketUrl, {
        withCredentials: !configuredSocketUrl,
        ...(authPayload ? { auth: authPayload } : {}),
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 15000,
      });

      const handleUnread = (data: { unreadCount: number }) => {
        queryClient.setQueryData(['unread-count'], { unreadCount: data.unreadCount });
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
        broadcastSync('notifications:changed', { unreadCount: data.unreadCount });
      };

      const handleNewOrUpdate = (notif: any) => {
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
        queryClient.invalidateQueries({ queryKey: ['unread-count'] });
        queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
        queryClient.invalidateQueries({ queryKey: ['trainer-dashboard'] });
        queryClient.invalidateQueries({ queryKey: ['student-dashboard'] });
        queryClient.invalidateQueries({ queryKey: ['notices'] });
        queryClient.invalidateQueries({ queryKey: ['schedule'] });
        broadcastSync('notifications:changed', {});

        if (user?.settings?.soundEnabled !== false) {
          playSubtleChime();
        }

        pushToast({
          tag: notif.title || 'Notification',
          title: notif.message || notif.title,
          message: notif.metadata?.courseShortName
            ? `${notif.metadata.courseShortName} · ${notif.metadata.studentsPresent} present`
            : notif.metadata?.timeRangeIst || 'Click to view details',
          variant:
            notif.type === 'CLASS_REMINDER_5MIN' ||
            notif.type === 'CLASS_REMINDER_30MIN' ||
            notif.type === 'CLASS_REMINDER_START'
              ? 'reminder'
              : 'default',
          link: notif.link || '/notifications',
        });
      };

      socket.on('notification:unread', handleUnread);
      socket.on('notification:new', handleNewOrUpdate);
      socket.on('notification:update', handleNewOrUpdate);
    }

    connectSocket();

    return () => {
      cancelled = true;
      socket?.disconnect();
    };
  }, [user, queryClient, pushToast, broadcastSync]);

  const login = async (email: string, password: string) => {
    const data = await apiFetch<{ user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setUser(data.user);
    queryClient.invalidateQueries({ queryKey: ['unread-count'] });
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
    return data.user;
  };

  const logout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' }, false);
    } finally {
      setUser(null);
      queryClient.clear();
      broadcastSync('auth:logout');
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, isLoading, theme, toggleTheme, login, logout, refreshUser, setUser, broadcastSync }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
