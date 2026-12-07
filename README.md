# Lab Connect web

The Next.js frontend of Lab Connect, a marketplace for booking NABL-accredited lab tests. This repo is one of two: the API lives in `../nabl-labconnect-backend`. The plan, locked decisions and the design reference (`Lab_Connect_Prototype.html`) are in the parent folder.

Current state: phases F0 to F9. On top of the foundation (design tokens, component library, app shell, contract sync) the app has the typed API client, real sessions, login, buyer sign-up with an emailed verification code, the lab application with its admin review, the lab profile, bank account verification by the admin, lab search, the lab page, the booking form, the bookings lists, the booking page for all three roles, the lab's decisions (accept, counter, reject), and the rest of the booking journey: payment through the mock checkout, invoices, printable sample slips, dispatch, cancelling after payment, sample intake with deviation consent, report upload, release and amendment, share links, the buyer's Reports page, the shared-report page and the public verify page. On top of that: the lab's Payouts page (balances, Disburse, payout history, ledger), disputes and ratings on the booking page, the notifications bell, and the admin screens (overview, all bookings, labs with suspend and restore and a Create lab form, disputes, refunds, ledger, settings, audit log) with the admin's controls on the booking page. The `pnpm e2e` Playwright run covers the whole journey from a lab's application to its payout.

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
| `pnpm e2e` | End-to-end run: prepare the e2e environment, build, start the servers, run Playwright, stop (see below) |
| `pnpm e2e:up` / `pnpm e2e:test` | Start the e2e servers and keep them up / run the specs against them |

## Stack

Next.js 16 (App Router, Turbopack, Cache Components), React 19, Tailwind CSS 4 (CSS-first theme, `@tailwindcss/turbopack` loader), TanStack Query 5, React Hook Form 7 with `@hookform/resolvers`, Zod 4 (same major as the API), Vitest 5.

Next.js 16 differs from earlier versions in ways that matter here; `AGENTS.md` points to the bundled docs in `node_modules/next/dist/docs/`. In particular: middleware is `src/proxy.ts`, and with Cache Components anything that reads cookies, params or the current path at request time must sit inside `<Suspense>`.

## Folder structure

```text
scripts/contract-sync.mjs      contract sync and check
scripts/e2e.mjs                end-to-end run: e2e database, API, worker and web, then Playwright
e2e/                           Playwright specs (*.e2e.ts), flows.ts (steps of the journey), support.ts, config.mjs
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
│   │                          FilterChip, Table, Pager, Banner, Toast, EmptyState, Loading, ErrorState, Stat, KeyValue,
│   │                          FileUpload, FileListUpload, Icon, PageHeader, StarRating
│   ├── shell/                 TopBar, SideNav, TabBar, AppShell, PublicShell, RoleShell, SessionShell, ThemeSwitch, nav.ts,
│   │                          NotificationsButton (the bell; fed by a NotificationsProvider)
│   ├── lab/                   CertChip (accreditation chip) and its rules, LabResultCard (one search result)
│   └── booking/               StatusChip, ProgressTrack, MiniTrack, BookingRow, BookingHeader, BookingTestsTable,
│                              NextActionBox, Timeline, PriceBreakdown, SampleSlip, status.ts (label and tone per status)
├── features/                  one folder per area: query hooks (hooks.ts), form logic (forms.ts) and screens
│   ├── auth/                  login and sign-up by emailed code, sign-out
│   ├── files/                 upload, open through a signed link, FileRow
│   ├── lab-application/       /join form, admin list, detail and review
│   ├── lab-profile/           details, request form, tests, slots, holidays, bank account
│   ├── search/                /search and /labs/[id]: url.ts (filters in the address), lab.ts (banner, selection)
│   ├── booking/               /labs/[id]/book, /bookings, /bookings/[id], /lab/requests, /lab/bookings:
│   │                          next-action.ts (the next-action box per role and status), estimate.ts, forms.ts,
│   │                          ActionDialogs (reject, counter, cancel, withdraw), JourneyActions (the rest of the
│   │                          journey on the booking page), refund.ts (refund previews), rates.ts (live fee rates),
│   ├── payment/               /mock-checkout, return.ts (coming back from the gateway), InvoicesPanel
│   ├── dispatch/              sample slips (slips.ts, SlipsDialog), record and correct the dispatch
│   ├── intake/                /lab/intake: find by slip code, CheckInDialog; forms.ts (outcome from the answers)
│   ├── reports/               /lab/testing, /reports, /verify, /shared/[token]; upload, release, amend, share links;
│   │                          coverage.ts (which samples the PDFs cover)
│   ├── admin-labs/            the labs table: bank account verification, suspend and restore
│   ├── admin/                 /admin, /admin/bookings, refunds, ledger, settings, audit log; overview.ts (tiles,
│   │                          exceptions, status filter), settings.ts (rates as percentages), audit.ts, the admin's
│   │                          booking dialogs (cancel with full refund, clear flags, process refund)
│   ├── disputes/              raise and close a dispute, the dispute panel, the buyer's stars, /admin/disputes
│   ├── lab-money/             /lab/payouts; disburse.ts (eligibility and the Disburse form)
│   ├── notifications/         the bell's data: polling, mark as read, group.ts (by day in Asia/Kolkata)
│   └── shell/                 LiveShell: navigation counts and notifications for the signed-in layouts
└── lib/
    ├── api.ts                 callApi(): the typed client built on the contract's ROUTES; ApiError
    ├── api-server.ts          serverApi(): the same call from a server component, with the visitor's cookies
    ├── forms.ts               contractResolver and helpers that connect React Hook Form to contract schemas
    ├── form-testing.ts        helpers for resolver unit tests
    ├── format.ts              INR, dates in Asia/Kolkata, time left
    ├── query-provider.tsx     TanStack Query client; sends the visitor to /login when the session has ended
    ├── routes.ts              role homes, the lc_role cookie, and which role may open which path
    ├── session.ts             getSession() and requireSession() (server)
    ├── session-context.tsx    useSession() for client components
    ├── use-now.ts             the current time, refreshed, for countdowns
    └── theme.ts, theme-init.ts  auto/light/dark choice
```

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

- `pnpm contract:sync` copies `../nabl-labconnect-backend/src/contract/**/*.ts` (not `*.spec.ts`) into `src/contract/`, deletes files that no longer exist in the source, and prepends a "generated, do not edit" header to each file.
- `pnpm contract:check` exits 1 and lists the files when the copy differs from the source (missing, differs, stale). If the API repo is not present it prints a notice and exits 0, so a checkout of this repo alone still builds.
- Set `LAB_CONNECT_API_DIR` if the API repo is not at `../nabl-labconnect-backend`.
- `src/contract/` is committed. To change the contract, edit it in the API repo, then sync; a breaking change goes in together with the matching web change.
- App code imports the contract only as `import { ... } from '@/contract'`. ESLint refuses deep or relative imports into the folder and does not lint the generated files.

## Calling the API

Every call goes through `callApi` in `src/lib/api.ts`. It takes a route key from the contract's `ROUTES` and that route's typed `params`, `query` and `body`, and resolves to the typed response:

```ts
const tests = await callApi('labTestsList', { query: { page: 1 } });
await callApi('labTestsUpdate', { params: { id }, body: { pricePaise: 85000 } });
const file = await callApi('fileUpload', { body: { kind: 'application_form' }, file }); // multipart
```

- In the browser the session cookie travels with `credentials: 'include'`. In a server component use `serverApi` from `src/lib/api-server.ts`, which forwards the request's `Cookie` header (it must run inside `<Suspense>`).
- A failure throws `ApiError` with the contract's `code`, `message`, `details` and the HTTP status. `validationIssues(error)` gives the field messages of a `VALIDATION_FAILED` answer.
- In development the client warns in the console when an answer does not match the contract's response schema.
- Components do not call `callApi` directly: each feature has query and mutation hooks in `src/features/<area>/hooks.ts`.

## Sessions and roles

There are three roles (`buyer`, `lab`, `admin`, from the contract). The API sets two cookies when a sign-in is finished: `lc_session` (httpOnly, the session) and `lc_role` (readable, a routing hint).

There are no passwords. Signing in takes two steps (`features/auth/SignIn.tsx`): the email (`POST /auth/otp`, which emails a 6-digit code), then the code (`POST /auth/login`). Buyer sign-up (`features/auth/SignUpForm.tsx`) works the same way: the details are checked and a code is emailed (`POST /auth/signup/otp`), and the account is created with the code (`POST /auth/signup`). Both code steps use `OtpCodeStep` (the code input, a resend link after 30 seconds, and a way back). Approved labs get an onboarding email with a link to `/login`. In development the API's `LOGIN_CODE_DEMO=000000` makes every code `000000`; otherwise read it in Mailpit (http://localhost:8026) or the API log. The e2e run uses real codes and reads them from Mailpit.

- `src/proxy.ts` reads `lc_role` and redirects each visitor to the area the role may open (`src/lib/routes.ts`). This is a convenience, not security.
- The layout of every signed-in area (`RoleShell`, and `SessionShell required` for the shared booking page) confirms the session with `GET /auth/me` through `requireSession()` and redirects to `/login` when there is none, or to the user's own home when the role does not match. The top bar shows the user's name, role and organisation from that answer; client components read it with `useSession()`.
- Sign out calls `POST /auth/logout`. When any call made from a signed-in page answers `UNAUTHENTICATED`, the browser is sent to `/login`.

## Forms

A form keeps what its inputs hold (strings, booleans). A pure `toBody` function in the feature's `forms.ts` turns those values into the request body, and `contractResolver(schema, toBody)` validates that body with the contract's Zod schema (through `zodResolver`), so the browser applies the API's rules. Field names equal body paths, which is how messages find their inputs. `applyApiError` puts the API's field messages on the inputs and returns the message to show for the form as a whole. These functions are unit tested without a browser (`forms.test.ts`).

Money inputs hold rupees as text and are converted with `rupeesToPaise`; an empty price is `null` ("price on request").

## Search and bookings

- **Search suggestions.** "What do you need tested?" is a `Combobox` (`components/ui`, the WAI-ARIA combobox pattern: arrow keys, Enter, Escape). It asks `GET /search/suggest` 200 ms after the last key (`useSearchSuggestions`: cached for five minutes, older requests aborted, the previous list kept while the next loads) and shows tests, products, standards and labs with the typed words in bold (`features/search/suggestions.ts`). Choosing a lab opens its page; choosing anything else searches for it at once; Enter without choosing searches for the text as typed.
- **Search state lives in the address.** `features/search/url.ts` is the only code that reads or writes `/search?q=&city=&discipline=&tat=&sort=&page=`. The chosen tests travel the same way: `/labs/[id]/book?tests=id,id`. The bookings lists keep `?view=` and `?page=`.
- **The booking form holds a slot.** Choosing a slot calls `POST /bookings/slot-hold`; the form shows the hold's remaining time, and when it ends (or the API answers `SLOT_HOLD_EXPIRED` / `SLOT_UNAVAILABLE`) the slot is cleared and the buyer picks again. Files are uploaded first, then the booking references them.
- **The estimate uses the contract's `computeAmounts`** with the live rates from the public `GET /settings/rates` (`useFeeRates` in `features/booking/rates.ts`); the contract's `DEFAULT_SETTINGS` (`standardFeeRates`) stand in only while they load. The booking page always shows the amounts and rates the API stored.
- **The booking page is driven by `allowedActions`.** `features/booking/next-action.ts` maps role and status to the title, text and buttons of the next-action box; a button shows only when the API allows its action.
- **The journey's actions** (pay, slips, dispatch, cancelling after payment, check-in, deviation, reports, share links, disputes and the admin's controls) run through `useJourneyActions` in `features/booking/JourneyActions.tsx`, which owns their dialogs. Refund amounts shown before a cancellation or a declined deviation come from the contract's `computeRefund` with the booking's own fee rates (the live rates only when an older answer lacks them; `features/booking/refund.ts`). The buyer's rating has no dialog: the box shows five stars in place of the "Rate the lab" button, and a click rates at once.

## Payment, dispatch, intake and reports

- **Paying.** "Pay now" starts a payment (`POST /bookings/:id/payments`) with a fresh idempotency key per click and sends the browser to the returned `checkoutUrl`. With the API's mock gateway that is this app's `/mock-checkout?order=`, which shows the order, a method choice, "Pay" and "Simulate failed payment". The mock gateway answers with the booking page's address; the checkout page adds `?payment=paid|failed`. With the API's ICICI Bank gateway (`PAYMENT_GATEWAY=icici`) `checkoutUrl` is ICICI's own page, and after paying ICICI posts the browser to the API, which confirms the payment with ICICI and redirects to the booking page with the same `?payment=` parameter. The booking changes only through the gateway's webhook, so on `paid` the booking page says "Confirming your payment…" and refreshes every two seconds until the status moves (`features/payment/return.ts`); on `failed` it says no money was taken.
- **Sample slips** come from `GET /bookings/:id/slips`, one `SampleSlip` per sample, with packing instructions. Printing uses the browser's print: `PrintRoot` renders the slips straight into `<body>`, and the print rules in `globals.css` remove everything else from the paper.
- **Dispatch.** Count and batch are typed again; the API's `COUNT_MISMATCH` and `BATCH_MISMATCH` messages appear under those fields (`applyApiErrorWithCodes` in `lib/forms.ts`). Afterwards only the courier name, AWB and expected arrival can be corrected, and only what changed is sent.
- **Intake.** The receiver types the code and batch from the slip, the count received and five checks. The outcome follows from the answers (`features/intake/forms.ts`): all fine is `accepted`, anything off is `deviation` with a note that lists what was found, and "Reject sample" is `rejected` after showing the refund. At least one photo is needed to check a sample in.
- **Reports.** The lab uploads its own signed PDF and types the ULR, for the whole booking or one sample, as a draft; "Release to buyer" is enabled once every sample is covered (`features/reports/coverage.ts`, or the API's `uncoveredSampleIds`). An amendment uploads a corrected PDF with a reason under the same ULR; the earlier version is shown superseded. The buyer downloads through short-lived links and makes share links with an expiry (`/shared/[token]` opens them signed out).
- **Verify.** `/verify?ulr=` shows a ULR's lab, sample, current version and earlier versions. "Check a PDF" computes the file's SHA-256 in the browser (`lib/sha256.ts`, Web Crypto) and sends only the hash.
- **Navigation badges** come from `GET /bookings` (`viewCounts` for the buyer, `total` of a one-row status query for the lab and the admin) plus pending refunds for the admin. The layouts pass `LiveShell` to the shell, which also feeds the bell.

## Payouts, disputes, notifications and admin

- **Payouts.** `/lab/payouts` shows pending, available and paid-out totals from `GET /lab/balance`. Disburse is enabled only with a verified bank account and something available (`disburseState`); otherwise the reason is shown next to the disabled button. The amount defaults to the whole available balance and may not exceed it.
- **Disputes.** The buyer raises one (reason and note) while `raise_dispute` is allowed; the admin closes it with a note from the booking page or `/admin/disputes`. A dispute never moves money. The dispute panel shows its status and the admin's note to all three roles.
- **Notifications.** The bell polls `GET /notifications` every minute (and when the tab regains focus), groups by day, links to the booking (following a link marks it read) and offers "Mark all as read".
- **Admin.** The overview links each stage tile to `/admin/bookings?status=...`; that list keeps `q`, `status` and `page` in the address. Settings shows rates as percentages (`lib/percent.ts` converts to basis points without floating point) and uploads a new application template before saving. Suspending a lab explains what happens to its open bookings before it is done.

## End-to-end tests

Playwright specs in `e2e/` drive the real app in the installed Google Chrome (`channel: 'chrome'`), each person (lab, buyer, admin) in their own browser context:

- `full-flow.e2e.ts`: a lab applies on `/join` with its PDF, the admin approves, the lab signs in from its onboarding email with a code read from Mailpit, adds a priced test, its request form, slots and a bank account, the admin verifies the account; a buyer signs up with an emailed code, searches, books with a filled request form; the lab counters, the buyer accepts and pays on the mock checkout after one failed attempt, opens the slips and records a courier dispatch; the lab checks the sample in by slip reference, uploads the report with its ULR and releases it; the buyer downloads it, verifies it on `/verify` by ULR and by file, and rates the lab; the lab's balance moves from pending to available, the lab disburses, and the admin sees the payout in the ledger.
- `intake-reject.e2e.ts`: the lab rejects a sample at intake; the buyer sees the refund; the admin processes it.
- `request-expiry.e2e.ts`: a request expires through the sweep (the reply deadline is moved into the past in the e2e database, then the API's one-shot sweep, `dist-e2e/jobs-once.js`, runs).
- `dispute.e2e.ts`: a dispute is raised and closed; the lab's balance does not change.

The shorter specs create their lab through the admin's Create lab screen. Every run uses new names, emails, GSTINs, batches and ULRs, so the suite runs again and again on the same database.

`pnpm e2e` (`scripts/e2e.mjs`) never touches the dev setup. With the docker services of the API repo running, it:

1. creates the database `labconnect_e2e` if needed, applies the migrations and runs the seed (the admin `priya@labconnect.in` comes from it);
2. creates the bucket `labconnect-e2e` and uses Redis database 5;
3. builds the API into `../nabl-labconnect-backend/dist-e2e` and the web app into `.next-e2e` (`NEXT_DIST_DIR`), with `NEXT_PUBLIC_API_URL=http://localhost:3141/v1`;
4. starts the API on 3141, the worker, and `next start` on 3140 (logs in `.tmp/e2e/logs/`);
5. runs `playwright test` (extra arguments are passed on: `pnpm e2e -- dispute`), then stops the three servers.

`E2E_SKIP_BUILD=1` reuses the last builds. Ports, database, Redis database, bucket and the Mailpit address can be changed with the variables in `e2e/config.mjs`. Traces, screenshots and the HTML report go to `.tmp/e2e/` (`pnpm exec playwright show-trace .tmp/e2e/results/<test>/trace.zip`); on a failure each person's page is saved there too.

## CI and Docker image

`.github/workflows/ci.yml` runs on every pull request and every push to `main`: lint, typecheck, unit tests and build; a contract check against the backend repo (needs the `BACKEND_REPO_TOKEN` secret, a read-only token for `ITCELL-QCI/nabl-labconnect-backend`; skipped with a warning without it); and, on `main` only after both pass, publishes `ghcr.io/itcell-qci/nabl-labconnect-frontend:latest` and `:sha-<commit>`.

The image runs the standalone Next.js server on port 3100. `NEXT_PUBLIC_API_URL` is baked in at build time, because the browser calls the API directly: CI takes it from the repository variable `NEXT_PUBLIC_API_URL` (for example `https://api.example.com/v1`), and refuses to publish without it. A local build: `docker build --build-arg NEXT_PUBLIC_API_URL=http://localhost:3101/v1 -t labconnect-web .`

The end-to-end run is not part of CI; run `pnpm e2e` locally before user acceptance testing.

## Conventions

- Money is integer paise; show it with `formatINR`. Dates are shown in Asia/Kolkata with `formatDate` and `formatDateTime`. Deadlines use `timeLeft`.
- API calls go through `callApi` and the feature hooks; forms use React Hook Form with the contract's Zod schemas (see above).
- Every page handles loading (`Loading`), empty (`EmptyState`) and error (`ErrorState`) states.
