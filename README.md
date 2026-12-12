[![CI](https://github.com/narek-keshishyan/api-admin-dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/narek-keshishyan/api-admin-dashboard/actions/workflows/ci.yml)

# API Admin Dashboard

A modern admin dashboard built with **React**, **TypeScript**, and **Vite** for managing backend services such as jobs, users, and rate limits.

## Tech Stack

| Technology | Purpose |
| --- | --- |
| React 18 | UI library |
| TypeScript | Type safety |
| Vite | Build tool & dev server |
| React Query (TanStack) | Server-state management & caching |
| TailwindCSS | Utility-first styling |
| Axios | HTTP client |
| React Router | Client-side routing |

## Features

- **Dashboard** — system metrics at a glance (users, jobs, uptime, response time).
- **Jobs** — list background jobs, filter by status, retry failed jobs.
- **Users** — list all users, click a row to view user details.
- **Rate Limits** — visualise current rate-limit usage with progress bars, reset limits per endpoint.
- Responsive layout with mobile hamburger menu.
- Loading spinners and error banners on every page.
- Auto-refetch via React Query to keep data fresh.

## Project Structure

```
src/
├── api/
│   └── client.ts          # Axios instance, TypeScript interfaces, API functions
├── components/
│   ├── Card.tsx            # Reusable metric / info card
│   ├── Navbar.tsx          # Top navigation bar (responsive)
│   └── Table.tsx           # Generic, type-safe data table
├── hooks/
│   ├── useJobs.ts          # React Query hooks for jobs + retry mutation
│   └── useUsers.ts         # React Query hooks for user list & detail
├── pages/
│   ├── Dashboard.tsx       # System metrics overview
│   ├── Jobs.tsx            # Job list with status filter & retry
│   ├── Users.tsx           # User list with detail panel
│   └── RateLimits.tsx      # Rate limit cards with usage bars & reset
├── App.tsx                 # Router setup & layout shell
├── main.tsx                # Entry point — React Query provider
├── index.css               # Tailwind directives
└── vite-env.d.ts           # Vite type declarations
```

### Architecture Decisions

- **API layer** (`src/api/client.ts`) — a single Axios instance with a response-error interceptor. All endpoint functions and shared TypeScript interfaces live here so pages and hooks stay lean.
- **Hooks** (`src/hooks/`) — thin wrappers around `useQuery` / `useMutation` that encapsulate query keys, refetch intervals, and cache invalidation logic.
- **Reusable components** (`src/components/`) — `Table` is fully generic (`Table<T>`) and accepts column definitions with either a key accessor or a render function. `Card` supports value display, icons, subtitles, and child content. `Navbar` is responsive with a mobile slide-down menu.
- **Pages** (`src/pages/`) — each page composes hooks and components, handling loading / error / empty states consistently.

## Getting Started

### Prerequisites

- Node.js ≥ 22.12 (needed by the test runner; matches CI)
- npm or yarn

### Install & Run

```bash
# Install dependencies
npm install

# Start dev server (http://localhost:3000)
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

### Testing

Tests use [Vitest](https://vitest.dev/) with [Testing Library](https://testing-library.com/) in a jsdom environment. They mock the API layer, so no backend is needed. Vitest 5 needs Node.js 22.12 or newer.

```bash
# Run the suite once (what CI runs)
npm test

# Re-run on file changes
npm run test:watch
```

Test files sit next to the code they cover (`*.test.ts` / `*.test.tsx`); shared helpers are in `src/test/`. CI (`.github/workflows/ci.yml`) runs `npm ci`, `npm run build` and `npm test` on Node 22 and 24 for every push and pull request to `main`.

### Environment Variables

Create a `.env` file in the project root (optional):

```env
VITE_API_BASE_URL=http://localhost:8000/api
```

If not set, the app defaults to `http://localhost:8000/api`.

## License

MIT
