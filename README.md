# YouLearn — Sprint 3, Brief 2

React/Vite frontend for course discovery, enrollment, learner progression and trainer course management. The UI uses the existing Express/MongoDB API; authorization remains enforced by the backend.

## Routes

| Route | Access | Purpose |
| --- | --- | --- |
| `/courses` | Public | Search and filter published courses |
| `/courses/:courseId` | Public; enrollment for learners | Course details, enrollment and cancellation |
| `/login` | Public | Login, then restore the requested protected route |
| `/dashboard` | Learner or administrator | Learner progression or the existing admin space |
| `/learn/:courseId` | Learner | Continue at the first available module |
| `/learn/:courseId/modules/:moduleId` | Learner | Resource player; locked modules remain blocked |
| `/trainer/courses` | Trainer | Own courses, modules, resources, uploads and learner progress |
| `/403` | Public | Role is not allowed |
| `*` | Public | Not found |

Routing details are in [docs/routing.md](docs/routing.md).

## Setup

Requirements: Node.js 24.x and npm. Start MongoDB and the backend in `../lms-api` using that repository's setup instructions, then run:

```sh
npm ci
npm run dev
```

By default, Vite proxies `/api` to `http://localhost:3100`. Copy `.env.example` to `.env.local` only when changing the API base URL or development proxy target. Frontend variables must not contain JWT signing keys, database URIs, passwords or other secrets.

## Authentication and data flow

`AuthProvider` restores the JWT from `sessionStorage` by calling `GET /api/auth/me`. Only a valid active profile creates an authenticated session. Login stores the token after both login and profile verification succeed. Logout and a 401 from an authenticated, non-public API request abort requests and clear the token; public endpoint 401s do not expire the session. A temporary profile-verification outage retains the token for a later retry. The role is always taken from the backend profile.

`useAuth` reads the auth context. `useFetch` handles loading, error, abort-on-cleanup and refetch for read requests. Mutations remain in explicit form/button handlers. API services use the shared Axios client in `src/api/client.js` for base URL, session-token headers and normalized errors; multipart uploads pass `FormData` without a manually supplied content type. See [docs/auth-context.md](docs/auth-context.md), [docs/hooks.md](docs/hooks.md) and [docs/api-contract.md](docs/api-contract.md).

## Main workflows

- Public course discovery and details.
- Learner enrollment, cancellation, active-enrollment list, progress display and sequential module unlocking.
- Trainer-owned course creation/editing, publication, module ordering and editing, resource editing, supported file uploads, and enrolled learner progress.
- Direct access to locked resource content/completion is rejected by backend checks; frontend route guards are not treated as authorization.
- Loading, error and empty states are provided for catalog, enrollment, trainer course and learning views.

## Checks

```sh
npm run lint
npm test
npm run build
```

The unit/component suite runs with Vitest and Testing Library. A real API integration test is available with:

```sh
npm run test:integration
```

It requires local MongoDB and `../lms-api` dependencies. It creates a randomly named isolated database, uses temporary test identities and a test-only JWT secret, runs the API flows, removes generated upload files and drops only that temporary database in `finally`. It sets the email transport to the log driver. See [docs/test-plan.md](docs/test-plan.md) before running tests against a shared machine.

Optional browser checks use Microsoft Edge:

```sh
npm run test:browser
```

Production builds are written to `dist/`. Production hosting must provide HTTPS and a reverse proxy for `/api`; `vite preview` is not an API proxy.

## Jira and delivery

No Jira workspace or backlog was available in this task, so no Jira issue was created or changed. Proposed stories and acceptance criteria are recorded in [docs/jira-tickets.md](docs/jira-tickets.md). The earlier [docs/delivery.md](docs/delivery.md) is a historical Brief 1 report, not a current Brief 2 validation record.

Repository: https://github.com/bouhouchhamza/Youlearn_front
