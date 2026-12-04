import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { getClassWindowStatus } from '../src/lib/classWindow';

(globalThis as any).React = React;

const { AuthContext } = await import('../src/context/AuthContext');
const { JoinClassButton } = await import('../src/components/JoinClassButton');

function renderWithAuth(node: React.ReactElement, role: 'ADMIN' | 'TRAINER' | 'STUDENT' = 'TRAINER') {
  const mockAuth = {
    user: {
      id: 'u-1',
      name: 'Trainer',
      email: 'trainer@themasteracademy.com',
      role,
      status: 'ACTIVE' as const,
      isDemo: false,
      photoUrl: null,
      profileCompletion: 100,
      settings: {
        emailReminders: true,
        newSessionAlerts: true,
        soundEnabled: true,
        defaultLanding: '/dashboard',
        timeFormat: '12h' as const,
      },
    },
    isLoading: false,
    theme: 'dark' as const,
    toggleTheme: () => {},
    login: async () => {
      throw new Error('unused');
    },
    logout: async () => {},
    refreshUser: async () => {},
    setUser: () => {},
    broadcastSync: () => {},
  };

  return renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(AuthContext.Provider, { value: mockAuth }, node),
    ),
  );
}

test('JoinClassButton renders disabled "Class cancelled" state when CANCELLED', () => {
  const html = renderWithAuth(
    React.createElement(JoinClassButton, {
      batchId: 'batch-1',
      classLink: 'https://zoom.us/j/123456',
      startsAtUtc: new Date(Date.now() + 60_000).toISOString(),
      endsAtUtc: new Date(Date.now() + 3_600_000).toISOString(),
      classStatus: 'CANCELLED',
    }),
    'STUDENT',
  );

  assert.match(html, /Class cancelled/);
  assert.match(html, /disabled/);
  assert.doesNotMatch(html, /https:\/\/zoom\.us/);
});

test('JoinClassButton renders active Join Class link when class is LIVE and not cancelled', () => {
  const html = renderWithAuth(
    React.createElement(JoinClassButton, {
      batchId: 'batch-1',
      classLink: 'https://zoom.us/j/live999',
      startsAtUtc: new Date(Date.now() - 300_000).toISOString(),
      endsAtUtc: new Date(Date.now() + 1_800_000).toISOString(),
      classStatus: 'SCHEDULED',
    }),
    'TRAINER',
  );

  assert.match(html, /href="https:\/\/zoom\.us\/j\/live999"/);
  assert.doesNotMatch(html, /Class cancelled/);
});

test('getClassWindowStatus transitions cleanly across UPCOMING, STARTING_SOON, LIVE, ENDED', () => {
  const start = new Date('2026-12-01T10:00:00.000Z').toISOString();
  const end = new Date('2026-12-01T12:00:00.000Z').toISOString();

  assert.equal(
    getClassWindowStatus({
      classLink: 'https://zoom.us/j/1',
      startsAtUtc: start,
      endsAtUtc: end,
      now: new Date('2026-12-01T09:00:00.000Z').getTime(),
    }).state,
    'UPCOMING',
  );

  assert.equal(
    getClassWindowStatus({
      classLink: 'https://zoom.us/j/1',
      startsAtUtc: start,
      endsAtUtc: end,
      now: new Date('2026-12-01T09:55:00.000Z').getTime(),
    }).state,
    'STARTING_SOON',
  );

  assert.equal(
    getClassWindowStatus({
      classLink: 'https://zoom.us/j/1',
      startsAtUtc: start,
      endsAtUtc: end,
      now: new Date('2026-12-01T10:30:00.000Z').getTime(),
    }).state,
    'LIVE',
  );

  assert.equal(
    getClassWindowStatus({
      classLink: 'https://zoom.us/j/1',
      startsAtUtc: start,
      endsAtUtc: end,
      now: new Date('2026-12-01T12:05:00.000Z').getTime(),
    }).state,
    'ENDED',
  );
});
