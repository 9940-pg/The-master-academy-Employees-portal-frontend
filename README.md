# The Master Academy Portal — Frontend

React + TypeScript + Vite single-page web application for **The Master Academy** serving **Admins**, **Employees**, **Main Trainers**, **Trainers**, and **Students**.

- **Unified dark Indigo/Purple workspace UI** (`data-theme="dark"`) with responsive desktop & mobile navigation
- **Keyboard-first Smart Search (`/` & `Ctrl/Cmd + K`)** featuring debounced backend queries, category filtering, and matched-term highlighting
- **Consistent Notice Board timestamps** preserving original UTC-backed publication date/time while separately tracking **Last Updated**
- **Conflict-aware class scheduling** with per-session custom meeting links and full cancellation attribution
- **Real-time Socket.io notifications** paired with TanStack Query cache invalidation
- **First-party cookie authentication** in production through Vercel `/api/*` rewrites

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Quick Start](#quick-start)
- [Configuration (`frontend/.env.example`)](#configuration-frontendenvexample)
- [Directory Structure](#directory-structure)
- [Core Modules & UI Workflows](#core-modules--ui-workflows)
  - [Smart Global Search, Command Palette & Section Search](#smart-global-search-command-palette--section-search)
  - [Notice Board Auto Date, Time & Edit Flow](#notice-board-auto-date-time--edit-flow)
  - [Schedule, Custom Class Links & Cancellations](#schedule-custom-class-links--cancellations)
  - [Employee Onboarding & Portal Login Access](#employee-onboarding--portal-login-access)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [Development & Build Commands](#development--build-commands)
- [Vercel Deployment](#vercel-deployment)
- [Tips](#tips)

---

## Tech Stack

| Layer | Libraries & Tools |
| :--- | :--- |
| **Core** | React 18, TypeScript 5, Vite 7 |
| **Styling & UI** | Tailwind CSS 3, Radix UI (`@radix-ui/react-dialog`, `@radix-ui/react-select`), `lucide-react`, dark Indigo/Purple design system (`Space Grotesk` + `Inter`) |
| **State & Routing** | TanStack Query v5 (`@tanstack/react-query`), React Router v7, React Hook Form + Zod |
| **Charts, Time & Realtime** | Recharts, `date-fns`, `date-fns-tz` (`Asia/Kolkata` + user `12h`/`24h` formatting), `socket.io-client` |

---

## Quick Start

```bash
cd frontend
cp .env.example .env
npm install
npm run dev        # Launches Vite dev server at http://localhost:5173
```

> Make sure the backend API is running on `http://localhost:4000` (or configure `VITE_API_URL` / Vite proxy accordingly).

---

## Configuration (`frontend/.env.example`)

| Variable | Default / Example | Description |
| :--- | :--- | :--- |
| `VITE_API_URL` | `/api` | API base path (`vercel.json` proxies `/api/*` to Render in production) |
| `VITE_SOCKET_URL` | *(blank)* | Backend WebSocket origin (leave blank for Vite dev proxy, or set Render API URL in production) |
| `VITE_DEMO_MODE` | `false` | Set `true` only in local/demo environments to show quick-fill login hints |

---

## Directory Structure

```text
frontend/
├── public/                    # Brand logo, favicons & site.webmanifest
├── src/
│   ├── components/
│   │   ├── AppShell.tsx       # Responsive sidebar, topbar & notification bell
│   │   ├── CommandPalette.tsx # Ctrl/Cmd + K quick navigation & smart search
│   │   ├── GlobalSearch.tsx   # Top-bar search ("/" shortcut) w/ category tabs
│   │   ├── HighlightText.tsx  # Highlights matched keywords & backend synonyms
│   │   ├── JoinClassButton.tsx
│   │   ├── ScheduleModals.tsx # Conflict picker, Cancel modal & Reschedule modal
│   │   ├── TimeChip.tsx
│   │   └── ...                # Card, Modal, Drawer, Select, StatusPill, ToastContainer
│   ├── context/               # AuthContext, ToastContext, OverlayContext
│   ├── lib/
│   │   ├── api.ts             # Cookie-auth fetch wrapper w/ Render cold-start retries
│   │   ├── classWindow.ts     # IST join window computation & live countdowns
│   │   ├── person.ts
│   │   └── time.ts            # formatReadableDateTime & formatCancellationSummary
│   └── pages/                 # AdminDashboardPage, TrainerDashboardPage, StudentDashboardPage,
│                              # EmployeesPage, AddEmployeePage, StudentsPage, TrainersPage,
│                              # BatchesPage, BatchDetailPage, SchedulePage, MyClassesPage,
│                              # SessionsPage, NoticesPage, MaterialsPage, CurriculumPage,
│                              # ActivityLogPage, ProfilePage, SettingsPage, LoginPage, etc.
├── .env.example
└── vercel.json                # Proxies /api/* to Render API + SPA fallback rewrites
```

---

## Core Modules & UI Workflows

### Smart Global Search, Command Palette & Section Search
- **Global Search ([`GlobalSearch.tsx`](./src/components/GlobalSearch.tsx)) & Command Palette ([`CommandPalette.tsx`](./src/components/CommandPalette.tsx)):**
  - Category tabs (`All`, `People` / `Faculty`, `Batches`, `Classes`, `Notices`), 250ms/200ms debounced queries, recent search history, and clear `"No matching results found"` states.
  - Uses [`HighlightText.tsx`](./src/components/HighlightText.tsx) to highlight exact words, partial prefixes, and synonym matches returned by `/api/search`.
- **Section Pages:** Debounced search inputs, sorting/filtering controls, highlighted matches, and reset actions across **Notices**, **Batches**, **Schedule**, **Sessions**, **Study Material**, **Employees**, **Students**, and **Activity Log**.

### Notice Board Auto Date, Time & Edit Flow
- **Create & Edit ([`NoticesPage.tsx`](./src/pages/NoticesPage.tsx)):** Authorized trainers and admins publish notices without manual timestamp inputs; clicking **Edit** (`Pencil`) updates content while preserving the original **Published** date & time and recording **Last Updated**.
- **Unified Formatting ([`time.ts`](./src/lib/time.ts)):** Renders **`New`** badge (within 48h), **`Published: Date: ... · Time: ...`**, and **`Last Updated: Date: ... · Time: ...`** on both Trainer/Admin Notice Board and Student Portal ([`StudentDashboardPage.tsx`](./src/pages/StudentDashboardPage.tsx)) according to the user's `12h` / `24h` preference.

### Schedule, Custom Class Links & Cancellations
- **Schedule / Reschedule with Custom Link ([`SchedulePage.tsx`](./src/pages/SchedulePage.tsx), [`ScheduleModals.tsx`](./src/components/ScheduleModals.tsx), [`BatchDetailPage.tsx`](./src/pages/BatchDetailPage.tsx)):** Optional **Class / Meeting Link** URL field with fallback preview of the selected batch default link.
- **Cancellation Audit (`formatCancellationSummary`):** Every schedule, batch detail, and dashboard card displays cancellation reason, cancelling person's name/role, and exact cancellation timestamp.

### Employee Onboarding & Portal Login Access
- **Add Employee ([`AddEmployeePage.tsx`](./src/pages/AddEmployeePage.tsx)):** Includes **Initial login password** (show/hide toggle + strong password generator) for immediate account activation, plus one-click copy of `/set-password` invite links when left blank.
- **Employees Drawer ([`EmployeesPage.tsx`](./src/pages/EmployeesPage.tsx)):** Shows live **Portal Login Access** status (`Password active` vs `No password set`) with inline **Save password** and **Copy setup link** controls for Admins.

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `/` | Focus Global Search in the topbar |
| `Ctrl + K` / `Cmd + K` | Open Command Palette |
| `Esc` | Close active modal, drawer, or search overlay |

---

## Development & Build Commands

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite dev server at `http://localhost:5173` |
| `npm run typecheck` | Run TypeScript compiler check (`tsc --noEmit`) |
| `npm run lint` | Run ESLint across `src/**/*.{ts,tsx}` |
| `npm run build` | Type-check and compile production bundle (`tsc -b && vite build` -> `dist/`) |
| `npm run preview` | Serve compiled `dist/` bundle locally |

---

## Vercel Deployment

| Setting | Value |
| :--- | :--- |
| **Root Directory** | `.` (when deploying standalone repo `9940-pg/The-master-Academy-Employees-portal-frontend`) |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |
| **API Proxy ([`vercel.json`](./vercel.json))** | Rewrites `/api/:path*` to `https://master-academy-portal-api.onrender.com/api/:path*` + SPA fallback |

---

## Tips

- **First-party Cookies in Production:** Keeping `VITE_API_URL=/api` routes requests through Vercel's `/api/*` rewrite so `HttpOnly` JWT cookies work cleanly across desktop and mobile browsers.
- **Verify Before Pushing:** Run `npm run typecheck && npm run lint && npm run build` inside `frontend/` before pushing to `main` to keep Vercel auto-deploys green.
