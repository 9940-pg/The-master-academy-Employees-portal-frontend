# The Master Academy Portal — Frontend

React + TypeScript + Vite single-page web application for **The Master Academy** serving **Admins**, **Employees**, **Main Trainers**, **Trainers**, and **Students**.

---

## Tech Stack

- **Core:** React 18, TypeScript 5, Vite 7
- **Styling & Components:** Tailwind CSS 3, Radix UI (`@radix-ui/react-dialog`, `@radix-ui/react-select`), `lucide-react` icons, dark Indigo/Purple design system (`Space Grotesk` + `Inter`)
- **State & Networking:** TanStack Query v5 (`@tanstack/react-query`), React Router v7, React Hook Form + Zod
- **Charts, Time & Realtime:** Recharts, `date-fns`, `date-fns-tz` (`Asia/Kolkata` + browser timezone formatting), `socket.io-client`

---

## Directory Structure

```text
frontend/
├── public/                    # Brand logo, favicons & webmanifest
├── src/
│   ├── components/
│   │   ├── CommandPalette.tsx # Ctrl/Cmd+K quick switcher & smart search
│   │   ├── GlobalSearch.tsx   # Top-bar search ("/" shortcut) with categories & highlights
│   │   ├── HighlightText.tsx  # Highlights matched keywords & backend synonyms
│   │   ├── ScheduleModals.tsx # Conflict picker, Cancel modal & Reschedule modal (w/ link)
│   │   ├── JoinClassButton.tsx
│   │   ├── TimeChip.tsx
│   │   └── ...                # Card, Modal, Drawer, Select, StatusPill, Sidebar, etc.
│   ├── context/               # AuthContext, ToastContext, OverlayContext
│   ├── lib/
│   │   ├── api.ts             # Cookie-auth fetch wrapper with Render cold-start retries
│   │   ├── classWindow.ts     # IST join window computation & countdowns
│   │   ├── time.ts            # formatReadableDateTime & formatCancellationSummary
│   │   └── person.ts
│   └── pages/                 # AdminDashboardPage, TrainerDashboardPage, StudentDashboardPage,
│                              # EmployeesPage, AddEmployeePage, StudentsPage, TrainersPage,
│                              # BatchesPage, BatchDetailPage, SchedulePage, MyClassesPage,
│                              # SessionsPage, NoticesPage, MaterialsPage, CurriculumPage,
│                              # ActivityLogPage, ProfilePage, SettingsPage, LoginPage, etc.
├── .env.example
└── vercel.json                # Proxies /api/* to Render API + SPA fallback rewrites
```

---

## Implemented UI Workflows

### 1. Smart Global Search, Command Palette & Section Search
- **Global Search ([`GlobalSearch.tsx`](./src/components/GlobalSearch.tsx)) & Command Palette ([`CommandPalette.tsx`](./src/components/CommandPalette.tsx)):**
  - Keyboard shortcuts `/` (Global Search) and `Ctrl/Cmd + K` (Command Palette).
  - Category tabs (`All`, `People` / `Faculty`, `Batches`, `Classes`, `Notices`), 250ms/200ms debounced queries, recent searches history, and `"No matching results found"` states.
  - Uses [`HighlightText.tsx`](./src/components/HighlightText.tsx) to highlight partial words, multi-word matches, and synonyms returned by `/api/search`.
- **Section Pages:** Debounced search inputs, sort/filter controls, highlighted results, and empty reset states across **Notices**, **Batches**, **Schedule**, **Sessions**, **Study Material**, **Employees**, **Students**, and **Activity Log**.

### 2. Notice Board — Automatic Date, Time & Edit Modal
- **Creation & Edit ([`NoticesPage.tsx`](./src/pages/NoticesPage.tsx)):** Trainers and Admins publish notices without manually entering timestamps; clicking the **Edit** (`Pencil`) icon lets authorized staff modify notices while preserving the original **Published** date & time and recording a separate **Last Updated** date & time.
- **Consistent Formatting (`formatReadableDateTime` in [`time.ts`](./src/lib/time.ts)):** Displays **`New`** pill (<=48h), **`Published: Date: ... · Time: ...`**, and **`Last Updated: Date: ... · Time: ...`** on both Trainer/Staff Notice Board and Student Portal ([`NoticesPage.tsx`](./src/pages/NoticesPage.tsx) + [`StudentDashboardPage.tsx`](./src/pages/StudentDashboardPage.tsx)), respecting each user's `12h`/`24h` setting.

### 3. Schedule, Custom Class Links & Cancellation Details
- **Schedule / Reschedule with Custom Link ([`SchedulePage.tsx`](./src/pages/SchedulePage.tsx), [`ScheduleModals.tsx`](./src/components/ScheduleModals.tsx), [`BatchDetailPage.tsx`](./src/pages/BatchDetailPage.tsx)):** Includes an optional **Class / Meeting Link** URL field showing the selected batch's default link as fallback guidance.
- **Cancellation Details (`formatCancellationSummary`):** When a class is cancelled, all views (**Schedule**, **Batch Detail**, **My Classes**, **Admin/Trainer/Student Dashboards**) display the cancellation reason, cancelling person's name/role, and exact cancellation date & time.

### 4. Employee Onboarding & Portal Login Access
- **Add Employee ([`AddEmployeePage.tsx`](./src/pages/AddEmployeePage.tsx)):** Includes **Initial login password** (with show/hide toggle & one-click strong password generator) for immediate account activation, plus **Copy link** for `/set-password` invites when left blank.
- **Employees Drawer ([`EmployeesPage.tsx`](./src/pages/EmployeesPage.tsx)):** Admins see a **Portal Login Access** card showing password status (`Password active` vs `No password set`) with inline **Save password** and **Copy setup link** controls.

---

## Environment Variables (`frontend/.env.example`)

| Variable | Description |
| :--- | :--- |
| `VITE_API_URL` | API base path (default `/api` — proxied to Render in `vercel.json` or Vite dev config) |
| `VITE_SOCKET_URL` | Backend WebSocket origin (leave blank for same-origin/dev proxy, or set Render API URL in production) |
| `VITE_DEMO_MODE` | Set `true` only in local/demo environments to show login demo quick-fill hints; keep `false` in production |

---

## Development & Build Commands

```bash
cd frontend
cp .env.example .env
npm install
npm run dev        # Start Vite dev server at http://localhost:5173
npm run typecheck  # tsc --noEmit
npm run lint       # ESLint across src/**/*.{ts,tsx}
npm run build      # tsc -b && vite build -> dist/
npm run preview    # Preview production bundle locally
```

---

## Vercel Deployment Notes

- [`frontend/vercel.json`](./vercel.json) rewrites `/api/:path*` to your Render backend (`https://master-academy-portal-api.onrender.com/api/:path*`), allowing cookie-based JWT auth to work seamlessly on the Vercel origin without third-party cookie blocking.
- Configure Vercel project root directory to `.` (since `The-master-Academy-Employees-portal-frontend` repo is at root) with build command `npm run build` and output directory `dist`.
