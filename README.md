# Lab Connect web

The Next.js frontend of Lab Connect, a marketplace for booking NABL-accredited lab tests. This repo is one of two: the API lives in `../lab-connect-api`. The plan, locked decisions and the design reference (`Lab_Connect_Prototype.html`) are in the parent folder.

Current state: phase F0 (foundation). Design tokens, component library, app shell, route skeleton and contract sync are in place. There is no real sign-in and no API calls yet.

## Setup

Requires Node 24 (`.nvmrc`) and pnpm 11.

```bash
nvm use
pnpm install
cp .env.example .env.local     # NEXT_PUBLIC_API_URL=http://localhost:3101/v1
pnpm contract:sync             # only needed when the API contract changed
pnpm dev                       # http://localhost:3100
```

The web app runs on port **3100** (`dev` and `start`). The API is expected at `http://localhost:3101/v1`.

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Dev server on port 3100 |
| `pnpm build` | Production build |
| `pnpm start` | Serve the production build on port 3100 |
| `pnpm typecheck` | Generate route types, then `tsc --noEmit` |
| `pnpm lint` | ESLint |
| `pnpm test` | Vitest, single run (`pnpm test:watch` to watch) |
| `pnpm contract:sync` | Copy the API contract into `src/contract/` |
| `pnpm contract:check` | Fail if `src/contract/` differs from the API repo |

## Stack

Next.js 16 (App Router, Turbopack, Cache Components), React 19, Tailwind CSS 4 (CSS-first theme, `@tailwindcss/turbopack` loader), TanStack Query 5, React Hook Form 7 with `@hookform/resolvers`, Zod 4 (same major as the API), Vitest 5.

Next.js 16 differs from earlier versions in ways that matter here; `AGENTS.md` points to the bundled docs in `node_modules/next/dist/docs/`. In particular: middleware is `src/proxy.ts`, and with Cache Components anything that reads cookies, params or the current path at request time must sit inside `<Suspense>`.

## Folder structure

```text
scripts/contract-sync.mjs      contract sync and check
src/
├── proxy.ts                   role-based redirects (Next.js "proxy", formerly middleware)
├── contract/                  GENERATED copy of the API contract. Never edit. Import from "@/contract".
├── app/
│   ├── layout.tsx             font, theme script, Query and Toast providers
│   ├── globals.css            design tokens and their Tailwind mapping
│   ├── (public)/              login, signup, join, verify, shared/[token]
│   ├── (buyer)/               search, labs/[id], labs/[id]/book, bookings, reports
│   ├── (lab)/lab/             requests, bookings, intake, testing, profile, payouts
│   ├── (admin)/admin/         overview, bookings, labs, applications, disputes, refunds, ledger, settings, audit-log
│   ├── bookings/[id]/         booking detail, shared by all roles
│   └── dev/components/        component showcase (+ /booking and /search inside the app shell)
├── components/
│   ├── ui/                    Button, IconButton, Chip, Panel, Modal, Drawer, Field + inputs, SegmentedControl,
│   │                          FilterChip, Table, Banner, Toast, EmptyState, Stat, KeyValue, FileUpload, Icon, PageHeader
│   ├── shell/                 TopBar, SideNav, TabBar, AppShell, PublicShell, ThemeSwitch, nav.ts (per-role items)
│   └── booking/               StatusChip, ProgressTrack, MiniTrack, BookingRow, NextActionBox, Timeline,
│                              PriceBreakdown, SampleSlip, status.ts (label and tone per status)
└── lib/
    ├── api.ts                 typed fetch wrapper and ApiError
    ├── format.ts              INR, dates in Asia/Kolkata, time left
    ├── query-provider.tsx     TanStack Query client
    ├── routes.ts              role homes and which role may open which path
    ├── session.ts             getSession() (server): the seam phase F1 fills in
    ├── dev-session.ts         TEMPORARY dev role cookie; deleted in phase F1
    └── theme.ts, theme-init.ts  auto/light/dark choice
```

`features/` (API calls, query hooks and forms per area) is added from phase F1 on.

Every page other than `/login` and `/dev/components*` is a placeholder that names the phase which builds it.

## Design tokens and Tailwind

The prototype's CSS variables are copied into `src/app/globals.css` with the same names and values: light values on `:root`, dark values under both `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) }` and `:root[data-theme="dark"]`.

Tailwind 4 is configured in CSS, not in a config file. In `globals.css`:

- `@theme { --color-*: initial; ... }` removes Tailwind's stock palette, so only tokens (plus `white`, `black`, `transparent`, `current`) can be used as colours.
- `@theme inline { --color-surface: var(--surface); ... }` maps each token to a colour utility. `inline` makes the utility reference the variable, so every utility follows the theme with no `dark:` variants.

| CSS variable | Utilities (examples) |
|---|---|
| `--bg` | `bg-bg` |
| `--surface`, `--surface-2` | `bg-surface`, `bg-surface-2` |
| `--ink`, `--muted` | `text-ink`, `text-muted` |
| `--line` | `border-line`, `bg-line` |
| `--accent`, `--accent-ink`, `--accent-soft` | `bg-accent`, `text-accent-ink`, `bg-accent-soft` |
| `--brand` | `bg-brand` |
| `--good`, `--warn`, `--bad`, `--info`, `--gold` and each `-soft` | `text-good` + `bg-good-soft`, `text-bad` + `bg-bad-soft`, ... |
| `--scrim` | `bg-scrim` |

Rules for screens:

- Use these utilities, never raw hex values. For a one-off that needs a token inside a function, reference the variable: `shadow-[inset_3px_0_0_var(--accent)]`.
- Sizes follow the prototype's pixel values through arbitrary utilities (`text-[13px]`, `rounded-[10px]`, `px-[18px]`). The prototype's breakpoints are max-width ones, written as `max-[880px]:` (shell), `max-[980px]:` (two-column grids), `max-[600px]:` (forms, modal sheet).
- Base styles (15px IBM Plex Sans via `next/font`, tabular numerals, heading sizes 26/19/15px, 2px accent focus ring) are in `@layer base`.
- Build screens from `components/ui`, `components/shell` and `components/booking`. `/dev/components` shows every one of them.

Theme: `ThemeSwitch` (top bar) and `ThemeSegment` cycle auto, light, dark. The choice is stored in `localStorage` under `lc-theme` and applied as `data-theme` on `<html>`; an inline script in `<head>` applies it before first paint. "Auto" removes the attribute and the system setting decides.

## Contract sync

The API repo's `src/contract/` is the single source of truth for enums, Zod schemas, money rules, the booking transition table and error codes. This repo keeps a copy.

- `pnpm contract:sync` copies `../lab-connect-api/src/contract/**/*.ts` (not `*.spec.ts`) into `src/contract/`, deletes files that no longer exist in the source, and prepends a "generated, do not edit" header to each file.
- `pnpm contract:check` exits 1 and lists the files when the copy differs from the source (missing, differs, stale). If the API repo is not present it prints a notice and exits 0, so a checkout of this repo alone still builds.
- Set `LAB_CONNECT_API_DIR` if the API repo is not at `../lab-connect-api`.
- `src/contract/` is committed. To change the contract, edit it in the API repo, then sync; a breaking change goes in together with the matching web change.
- App code imports the contract only as `import { ... } from '@/contract'`. ESLint refuses deep or relative imports into the folder and does not lint the generated files.

## Roles and the temporary dev sign-in

There are three roles (`buyer`, `lab`, `admin`, from the contract). `src/lib/routes.ts` says which role may open which path; `src/proxy.ts` redirects accordingly, and `src/components/shell/nav.ts` holds each role's navigation.

Phase F0 has no authentication. The "Demo accounts" buttons on `/login` set a plain cookie (`lc_dev_role`) and the app treats it as the signed-in role. This is not security. The whole mechanism is `src/lib/dev-session.ts`; its header lists the four call sites phase F1 replaces with real sessions.

## Conventions

- Money is integer paise; show it with `formatINR`. Dates are shown in Asia/Kolkata with `formatDate` and `formatDateTime`. Deadlines use `timeLeft`.
- API calls go through `api` in `src/lib/api.ts`; failures throw `ApiError` with the contract's `code`, `message` and `details`.
- Forms use React Hook Form with the contract's Zod schemas through `zodResolver`.
