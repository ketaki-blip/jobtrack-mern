# JobTrack: Job Application Tracker (MERN)

JobTrack is a full-stack web app for keeping track of a job search: where you applied, what stage each application has reached, and when you need to follow up.

## The problem

When you apply to many companies at once, it gets hard to keep track. Applications end up spread across emails, job portals and spreadsheets. It's easy to forget which stage each one is at, or to miss a follow-up. JobTrack keeps all of it in one place: a list you can search and filter, a pipeline view of your statuses, and a reminder of the follow-ups due this week.

## Features

| Area | What it does |
|---|---|
| **Accounts** | Register and log in with email and password. Passwords are hashed with bcrypt, sessions use JWT, and the auth endpoints are rate-limited. |
| **Applications CRUD** | Add, view, edit and delete applications. Each one stores company, role, status, location, job URL, salary, applied date, follow-up date and notes. |
| **Quick status update** | Change an application's status straight from the list, without opening the edit form. |
| **Search, filter, sort, paginate** | Search company, role or location; filter by status; sort by newest, oldest, company or follow-up date. All of it happens on the server, and the filters are kept in the URL so they survive a page refresh and can be shared as a link. |
| **CSV export** | Download all your applications as a spreadsheet-ready `applications.csv` with one click. Values are escaped, and spreadsheet formulas are neutralised. |
| **Dashboard** | Totals, applications in progress, offers, response rate, a count for each status, and follow-ups due in the next 7 days. |
| **Data isolation** | Every query is limited to the logged-in user. Another user's records return `404`, so their IDs can't be guessed or checked. |
| **Validation** | Forms check input as you type (client side), and the API checks everything again with zod (server side). Errors are shown under the field they belong to. |
| **Error handling** | One central error handler turns every error into the same JSON shape. The UI shows clear messages for network failures, an expired session (you are logged out automatically), bad IDs and unknown routes. |

## Screenshots

| Dashboard | Applications list |
|---|---|
| ![Dashboard](docs/screenshots/03-dashboard.png) | ![Applications](docs/screenshots/04-applications.png) |

| Search + filter | Form validation |
|---|---|
| ![Search and filter](docs/screenshots/05-search-filter.png) | ![Validation](docs/screenshots/06-add-validation.png) |

| Login error | Register validation | Mobile |
|---|---|---|
| ![Login](docs/screenshots/01-login-error.png) | ![Register](docs/screenshots/02-register-validation.png) | ![Mobile](docs/screenshots/08-mobile.png) |

<!-- Optional: add a link to a short screen recording / Loom here -->

## Tech stack

- **Frontend:** React 19, React Router 7, Vite. Plain CSS, no UI library.
- **Backend:** Node.js, Express 5, Mongoose 9
- **Database:** MongoDB
- **Validation:** zod
- **Auth and security:** jsonwebtoken, bcryptjs, helmet, cors, express-rate-limit
- **Testing:** Node's built-in test runner (`node:test`), supertest, mongodb-memory-server

## Architecture

```
React (Vite)  ──fetch /api/*──►  Express API  ──Mongoose──►  MongoDB
  pages / components              routes → validate → controller
  AuthContext (JWT in             central error handler
  localStorage)
```

```
mern/
├── server/
│   ├── src/
│   │   ├── app.js                 # builds the Express app (no listen, so tests can import it)
│   │   ├── server.js              # loads config, connects to DB, starts listening
│   │   ├── config/                # env loading/validation, DB connection
│   │   ├── models/                # User, Application (Mongoose schemas + indexes)
│   │   ├── validators/            # zod schemas for bodies & query strings
│   │   ├── middleware/            # requireAuth, validate(schema), errorHandler
│   │   ├── controllers/           # request handlers (business logic)
│   │   ├── routes/                # URL → middleware → controller wiring
│   │   └── utils/                 # AppError, asyncHandler
│   ├── tests/                     # API tests against an in-memory MongoDB
│   └── scripts/                   # seed data, in-memory DB for local dev
├── client/
│   └── src/
│       ├── api/client.js          # fetch wrapper: base URL, token, ApiError
│       ├── context/AuthContext.jsx
│       ├── components/            # Layout, route guards, form pieces, badges
│       ├── pages/                 # Login, Register, Dashboard, Applications, New/Edit
│       └── utils/                 # constants, date formatting
└── docs/screenshots/
```

**Request flow (for example `PATCH /api/applications/:id`):**
`requireAuth` checks the JWT and sets `req.userId` → `validate(updateApplicationSchema)` parses and cleans the body into `req.validated.body` → the controller loads the record with `{ _id, user: req.userId }` (`404` if it isn't found or isn't yours) → applies the changes and saves. Any error thrown along the way reaches `errorHandler`, which sends back `{ error: { message, details? } }`.

### API

All `/api/applications` routes need an `Authorization: Bearer <token>` header.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Create an account → `{ user, token }` |
| POST | `/api/auth/login` | Log in → `{ user, token }` |
| GET | `/api/auth/me` | Get the current user |
| GET | `/api/applications?status=&search=&sort=&page=&limit=` | Paginated list → `{ items, pagination }` |
| POST | `/api/applications` | Create an application |
| GET | `/api/applications/:id` | Get one application |
| PATCH | `/api/applications/:id` | Partial update |
| DELETE | `/api/applications/:id` | Delete → `204` |
| GET | `/api/applications/stats` | Count per status + follow-ups due this week |
| GET | `/api/applications/export` | Download all your applications as `applications.csv` |

Status codes used: `400` validation or bad ID, `401` not logged in, `404` not found or not yours, `409` duplicate email, `429` rate-limited, `500` unexpected error (logged on the server; the client gets a generic message).

## Setup and running

**Prerequisites:** Node.js 20+ and a MongoDB database. That can be a local MongoDB, a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster, or the bundled in-memory database (option B below).

```bash
git clone <this-repo-url>
cd <repo>

# 1. Backend
cd server
npm install
cp .env.example .env        # then edit MONGO_URI and JWT_SECRET
```

`.env` settings:

| Variable | Example | Notes |
|---|---|---|
| `MONGO_URI` | `mongodb://127.0.0.1:27017/jobtrack` | or an Atlas `mongodb+srv://…` URI |
| `JWT_SECRET` | a long random string | `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `JWT_EXPIRES_IN` | `7d` | |
| `PORT` | `5000` | |
| `CLIENT_ORIGIN` | `http://localhost:5173` | used for CORS |

**Option A: you have MongoDB (local or Atlas)**
```bash
npm run seed     # optional: demo user demo@jobtrack.dev / demo1234 with sample data
npm run dev      # API on http://localhost:5000
```

**Option B: no MongoDB installed**
```bash
npm run db:memory   # terminal 1: temporary MongoDB on :27017 (data is lost when stopped)
npm run seed        # terminal 2
npm run dev         # terminal 2
```

**Frontend** (new terminal):
```bash
cd client
npm install
npm run dev      # http://localhost:5173
```
During development, Vite forwards (proxies) `/api` requests to `localhost:5000`, so no extra setup is needed. For a production build, set `VITE_API_URL` to the API's address (see `client/.env.example`) and run `npm run build`.

## Testing

```bash
cd server && npm test
```

**44 automated API tests** run against a fresh in-memory MongoDB, so you don't need a database for them. They cover:

- **Auth:** registration (password hashed, email lowercased, hash never returned), duplicate email `409`, field-level validation errors, login success, identical `401` message for a wrong password and for an unknown email, missing or tampered token.
- **CRUD:** create (checks the record really is in MongoDB), default status, required-field / enum / URL validation, the server ignoring a `user` field in the body, get, partial update (fields that weren't sent stay the same), clearing a date, rejecting an empty update, delete.
- **Authorization:** another user gets `404` on read, update and delete, and the record stays unchanged.
- **Querying:** filter by status, case-insensitive search, regex characters in a search treated as plain text, sort + pagination, rejection of bad query parameters.
- **Stats:** counts include statuses with zero, follow-ups due *today* are included, and closed or far-off follow-ups are excluded.
- **CSV export:** requires login, isn't mistaken for an `/:id`, contains only your own applications, and escapes commas, quotes, newlines and spreadsheet formulas.
- **Errors:** unknown route `404`, malformed JSON `400`.

**Frontend checks:** the frontend passes `npm run lint` (oxlint) and `npm run build`. I also tested the main user flows in a real browser (Playwright driving Edge against the running app): redirect to login when not logged in, register validation, wrong password, login, dashboard, list, search + filter, add-form validation, create, quick status change (still there after a reload), edit, delete, bad ID, 404 page, mobile layout, logout. No unexpected console errors. The screenshots above come from that run.

### Bugs found and fixed during testing

1. **Unhelpful validation message.** A field that was missing completely returned zod's default `"Invalid input: expected string, received undefined"`. Required strings now give messages like `"Role is required"`. A regression test was added.
2. **Follow-up due today was missing from the dashboard.** `<input type="date">` values are stored as UTC midnight, but the stats query compared them against the current time, so a follow-up due today already counted as past. The query now starts from the beginning of today (UTC). A regression test was added.
3. **Dates shown a day early in some time zones.** Date-only values are now formatted in UTC.
4. **Out-of-order list responses.** When filters changed quickly, a slow older response could overwrite a newer one. The list page now ignores responses from requests that are no longer current.
5. **Table layout.** `display: flex` on a `<td>` misaligned the row borders, and on mobile the table squeezed its columns instead of scrolling. Both fixed.

## Known limitations

- **The JWT is stored in `localStorage`.** That's simple, but an XSS bug could read it. An httpOnly cookie with CSRF protection would be safer in production. There's also no refresh token: when the token expires (7 days by default), you have to log in again.
- **No password reset or email verification.**
- **Search uses a case-insensitive regex.** That's fine for one user's data, but for large datasets a MongoDB text index or Atlas Search would be better.
- **Rate limiting uses in-memory storage**, so it resets when the server restarts and isn't shared between multiple instances.
- **There are no automated frontend unit tests.** The UI was checked with the browser walkthrough described above.
- **Dates have no time of day.** All dates are stored as UTC midnight.
- **Deleting needs a confirmation but can't be undone.**
- **Search box and browser history (found in Code0 task 4, not yet fixed).** After a search, the browser's Back button puts the old search back. A leading or trailing space in the search sends you back to page 1 when you change page. Both have the same cause: the search input isn't kept in step with the URL.
- **Other Applications-page edge cases (task 4):** a hand-edited URL with an invalid `page` or `sort` shows only an error, and `?page=99` shows the "no applications yet" message.
- **Deleted accounts:** `requireAuth` checks only the token's signature, not whether the user still exists. The app has no account deletion, so this can't happen today, but it would need fixing if that feature were added.
- **CSV export always exports everything**, ignoring the current filters.

## AI development experience: Code0

I used the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) for four activities: understanding code, building a feature, testing and code review. For each one I checked Code0's output against the source code and test results myself before accepting it.

### 1. Understanding the request flow
- **Task:** I asked CodeZero (OpenRouter, free model) to explain what happens when the frontend sends `PATCH /api/applications/:id`, going file by file through `server/src` in the order the request passes through them.
- **How Code0 helped:** It read the codebase itself (about 23 tool calls, roughly 2 minutes) and traced the full path: `app.js` (helmet → cors → JSON parser) → `applicationRoutes.js` → `requireAuth` → `validate(updateApplicationSchema)` → `asyncHandler` → `updateApplication` / `findOwned` → `errorHandler`. It explained why each step exists, including why `/stats` must be registered before `/:id`, and why another user's record returns `404` instead of `403`.
- **What I verified independently:** I checked each claim against the source files and found a few inaccuracies:
  - It said the config is "exported". It is actually passed into `createApp` and stored on `app.locals.config`.
  - It said `company` and `role` are required without noting that `.partial()` makes them optional for PATCH.
  - It listed `validate.js` as part of the error path. That file only *creates* the error; `errorHandler.js` sends the response.
  - One sentence about `204` was garbled.

  It also missed two details: sending `""` for a date turns it into `null` (how the form clears a date), and the shape of error responses, `{ error: { message, details } }`.
  To confirm the ownership and validation behaviour it described, I ran `npm test`: all 32 tests passed, including "does not let another user read, update or delete it" ([test run](docs/code0/task1-5-tests.png)).
- **Outcome:** The explanation was mostly accurate and gave me a clear map of the backend. Checking it against the code taught me as much as the explanation did.

| Code0 tracing the files | Code0's summary |
|---|---|
| ![Code0 task 1](docs/code0/task1-1.png) | ![Code0 task 1 summary](docs/code0/task1-4.png) |

### 2. Planning and building a CSV export feature
- **Task:** I asked Code0 to add an "Export CSV" feature: a `GET /api/applications/export` endpoint and a button on the Applications page. Code0 has a planning mode, so I had it write a plan first and approved it before any code was written.
- **How Code0 helped:** It explored the codebase and wrote a plan covering the controller, the route, the frontend button and the API client, with risks and verification steps ([plan](docs/code0/task2-1-plan.png)). After I corrected the plan, it built the feature:
  - a controller that only exports the logged-in user's applications, with dates as `YYYY-MM-DD`;
  - a route registered before `/:id`;
  - an `exportApplications` function in `client.js` that downloads the file as a blob;
  - an "Export CSV" button with an "Exporting…" state;
  - 4 new tests.

  It also added escaping for commas, quotes and newlines, and a guard against spreadsheet formula injection, which I hadn't asked for.
- **What I verified independently:**
  - **The plan had a routing bug.** It said to add the route "before the `deleteApplication` route" ([screenshot](docs/code0/task2-2-plan-route-bug.png)). But `router.get('/:id')` comes earlier, so `/export` would be treated as an application id and return `400`. This is the same reason `/stats` is registered first. I told Code0 to put `/export` before `/:id`, and it added a test proving `/export` is not read as an id.
  - **I read the diff.** The new client function reuses the existing token store, `ApiError` and 401 logout handler, so it behaves like the other requests.
  - **Gaps I found myself:** the formula guard covers `= + - @` but not a leading tab or carriage return, which OWASP also recommends handling. Code0 also built the frontend and tests even though they weren't in its task list, because "they were in the approved plan". That was reasonable, but it went beyond what it had been asked to do.
  - **I ran everything myself:** `npm test` (36/36 pass, 32 old plus 4 new), client `npm run lint` and `npm run build`.
  - **I checked it in the running app.** Code0 admitted it hadn't clicked the button. I logged in as the demo user, exported, and opened the file in Excel: 7 rows with the right columns. The `########` cells are just dates too wide for their columns. Without a token the endpoint returns `401`.
- **Outcome:** A working, tested CSV export. Partway through, the OpenRouter free tier ran out, so I switched Code0's provider to Claude (via the Claude Code CLI) to finish. The main lesson: the plan looked convincing but had a real routing bug. Reviewing a plan before approving it is worth the time.

| Export CSV button | Exported file in Excel |
|---|---|
| ![Export CSV button](docs/code0/task2-4-button.png) | ![CSV in Excel](docs/code0/task2-5-csv-excel.png) |

### 3. Finding and filling gaps in the test suite
- **Task:** I asked Code0 to compare `server/tests` against `server/src`, list the behaviour that no test covers, and add tests for the 3 most important gaps.
- **How Code0 helped:** It went through every route, controller, middleware and schema, and listed about 15 untested behaviours, grouped into auth/security, validation/queries and infrastructure. It handed the test writing to a separate "Test Writer" agent, reviewed the draft, and added 8 tests:
  - **Token edge cases:** a real token signed with the wrong secret, an expired token, a `Basic` instead of `Bearer` header, and a token whose user has been deleted.
  - **Stats isolation:** another user's applications and follow-ups never appear in your counts.
  - **PATCH safety:** a `user` field can't move an application to another account, and an invalid `status` or `jobUrl` returns `400` without changing the database.
- **What I verified independently:**
  - **The gap list is accurate.** Every file and line it cited was correct. It didn't claim a test was missing when one actually existed. Its most useful point: the existing "tampered token" test sends `abc.def.ghi`, which isn't a real token at all, so a correctly signed token with the wrong secret, or an expired one, had never been tested.
  - **Checking that the tests pass for the right reason.** Both a bad signature and an expiry return the same message, `Invalid or expired token`. So the expired-token test would also pass if it had been signed with the wrong secret. I checked that it signs with `test-secret`, the secret the test app actually uses ([tests/setup.js](server/tests/setup.js)). It does, so the test really exercises expiry. It hard-codes that secret instead of importing it, which is a small weakness.
  - **The "bug" it reported needs context.** Code0 said a deleted user's token still works on `/api/applications`, because `requireAuth` only verifies the signature and only `/me` checks that the user still exists. That's true of the code. But the app has no way to delete an account, so it can't happen today. It's a real weakness to fix if account deletion is ever added, not a current bug. I left the code unchanged.
  - **I ran `npm test` myself:** 44/44 pass (36 before plus 8 new).
- **Outcome:** 8 meaningful security and isolation tests, plus a written list of the remaining gaps (password rules, location search, sort orders, error-handler paths, health check, body limit) for later. The useful habit here was checking *why* a test passes, not just *that* it passes.

| Prompt and exploration | Gaps Code0 found |
|---|---|
| ![Code0 task 3 prompt](docs/code0/task3-1-prompt.png) | ![Untested behaviour list](docs/code0/task3-2-gaps.png) |
| **The 3 gaps it chose** | **Remaining gaps and the reported bug** |
| ![Top 3 gaps](docs/code0/task3-3-top3.png) | ![Remaining gaps and bug](docs/code0/task3-4-remaining-and-bug.png) |

### 4. Code review of the Applications page
- **Task:** I asked Code0 to review `client/src/pages/ApplicationsPage.jsx` (the largest frontend file) for bugs, edge cases and simplifications, ranked by severity, without changing anything.
- **How Code0 helped:** In about a minute it returned 16 findings: 2 high, 2 medium, 7 low and 5 nits. To support its edge cases it also checked the API client, the server's list query schema and the installed library versions. The main findings:
  1. **High: the search box overwrites the URL.** `searchInput` is set from the URL only on first render. After a search, pressing the browser **Back** button clears `search` in the URL, but the input still holds the old text, so the debounce effect writes it back after 350 ms. Back appears not to work.
  2. **High: a trailing space in the search breaks paging.** The URL stores the trimmed value (`"acme"`), but the input holds `"acme "`, so they never match. Each URL change re-runs the debounce effect, which resets `page`, so clicking page 2 jumps back to page 1.
  3. **Medium:** a bad query string such as `?page=-1` or `?sort=foo` gets a `400` from the server and leaves the page showing only an error.
  4. **Medium:** changing the status of the last row on the last page of a filtered list leaves an empty page.
  5. **Low:** `?page=99` tells a user who has applications "You haven't added any applications yet". Also: one shared `busyId` for all rows, errors that don't clear, the CSV download link being revoked immediately, and some readability nits.
- **What I verified independently:**
  - **#1 is real.** Lines 25 and 47-51 match its description exactly: `useState(search)` only reads the URL once, and nothing syncs it after that.
  - **#2 depends on a library detail, so I checked it.** The bug only happens if `setParams` gets a new identity every time the URL changes (that re-runs the effect). I read react-router 7.18.8's source: `setSearchParams` is a `useCallback` with `[navigate, searchParams]` as dependencies, so it does. The bug is real. I'd rate it medium rather than high, because it needs a leading or trailing space in the search.
  - **#3 is real.** `Number('-1') || 1` gives `-1`, and the server's schema (`page: z.coerce.number().int().min(1)`) rejects it. While `data` is still `null`, line 161 shows neither a spinner nor a list, only the error.
  - **#4 and #5 are real.** `handleDelete` steps back a page (line 91) but `handleStatusChange` doesn't (line 77). The empty-state message only checks `hasFilters`, never `pagination.total`.
  - **#11 (`jobUrl` scheme) is fair, not urgent.** The server accepts any URL scheme, but React 19 blocks `javascript:` links, so it isn't exploitable on this page today. Restricting the server to `http`/`https` is still the proper fix.
  - **None of its findings were wrong.** My only disagreement is the severity of #2. It also correctly noticed that #1 and #2 have the same root cause.
- **Outcome:** A useful review. The two search bugs are easy to miss because they only show up with browser history or a stray space. I didn't fix them as part of this task, which was review-only. They're listed above as known issues, and the fix Code0 suggested is to sync `searchInput` from the URL and compare trimmed values in the debounce effect.

| High-severity bugs (#1–2) | Medium bugs (#3–4) |
|---|---|
| ![High bugs](docs/code0/task4-1-high-bugs.png) | ![Medium bugs](docs/code0/task4-2-medium-bugs.png) |
| **Edge cases (#5–7)** | **Low issues (#8–11)** |
| ![Edge cases](docs/code0/task4-3-edge-cases.png) | ![Low issues](docs/code0/task4-4-low-issues.png) |
| **Simplifications (#12–16)** | |
| ![Simplifications](docs/code0/task4-5-simplifications.png) | |

### Overall experience
- **What worked well:** Code0 reads the codebase on its own and cites exact files and line numbers, which made its answers easy to check. Its plan mode was the most valuable feature: seeing a plan before any code is written meant I could catch a design mistake (the `/export` route order) when it cost nothing to fix. It was also honest about its limits. It said when it hadn't tested something in the browser, and it listed the gaps it left open.
- **Where it needed correcting:** the task 1 explanation had a few small inaccuracies, the task 2 plan had a real routing bug, and in task 4 I'd rate one bug lower than it did. It also sometimes goes beyond what it was asked: it built the frontend and tests in task 2 without being asked, and in task 3 it offered to "fix" a bug that can't happen in the app today. Its output always needed checking.
- **Tooling:** partway through, the OpenRouter free tier hit its daily limit. I switched Code0's AI provider to Claude through the Claude Code CLI, and the conversation carried over.
- **How it changed my workflow:** I started treating Code0 like a fast colleague whose work I review. Ask for a plan, check it against the code, then let it build. Run the tests myself, and ask *why* a test passes, not just whether it does.
