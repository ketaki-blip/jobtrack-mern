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

**32 automated API tests** run against a fresh in-memory MongoDB, so you don't need a database for them. They cover:

- **Auth:** registration (password hashed, email lowercased, hash never returned), duplicate email `409`, field-level validation errors, login success, identical `401` message for a wrong password and for an unknown email, missing or tampered token.
- **CRUD:** create (checks the record really is in MongoDB), default status, required-field / enum / URL validation, the server ignoring a `user` field in the body, get, partial update (fields that weren't sent stay the same), clearing a date, rejecting an empty update, delete.
- **Authorization:** another user gets `404` on read, update and delete, and the record stays unchanged.
- **Querying:** filter by status, case-insensitive search, regex characters in a search treated as plain text, sort + pagination, rejection of bad query parameters.
- **Stats:** counts include statuses with zero, follow-ups due *today* are included, and closed or far-off follow-ups are excluded.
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

## AI development experience: Code0

> ✏️ **TODO (fill in yourself):** describe the work you actually did with the Code0 extension. Each entry needs: what you asked Code0, how it helped, what you checked yourself, and the final outcome.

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

### 2. _<Activity title>_
- **Task:**
- **How Code0 helped:**
- **What I verified independently:**
- **Outcome:**

### 3. _<Activity title>_
- **Task:**
- **How Code0 helped:**
- **What I verified independently:**
- **Outcome:**

### Overall experience
_<What worked well, where Code0's suggestions needed correcting, and how it changed your workflow.>_
