# API endpoint contract

The frontend base is `VITE_API_BASE_URL` (default `/api`). Authenticated calls send `Authorization: Bearer <token>` and do not send cookies. JSON writes use `application/json`; uploads send `FormData` without manually setting `Content-Type`, so the browser supplies the multipart boundary. The backend must enforce all role, ownership and enrollment checks.

## Axios client

The shared Axios instance is configured in `src/api/client.js`. It reads `VITE_API_BASE_URL`, uses a 15-second timeout, accepts JSON by default, and does not send cookies. Copy `.env.example` to `.env.local` to override the base URL; keep backend URLs and all secrets out of source code.

The request interceptor reads `eduLearn_token` from the existing `sessionStorage` strategy and adds a Bearer header when available. API calls may pass the current session token as request metadata for flows such as profile verification before login has stored the token. The interceptor does not store or refresh credentials. The login endpoint does not receive a previously stored token.

The response interceptor normalizes HTTP and network errors into `ApiError` with a safe user-facing message and status. A 401 invokes the existing session-expiration callback only for authenticated, non-public endpoints; public login/catalog requests do not expire a session. AuthProvider remains responsible for clearing session state and aborting its requests. No token refresh is attempted.

`src/services/api.js` retains the existing `authApi`, `request`, and `createCoursesApi` interfaces while sending JSON and binary requests through the shared client. Resource downloads request a Blob. Uploads pass `FormData` as Axios request data and leave `Content-Type` unset so the browser/runtime can add the multipart boundary.

## Authentication and catalog

| Method and path | Access | Contract used |
| --- | --- | --- |
| `POST /auth/login` | Public | `{ email, password }` -> `{ token }` |
| `GET /auth/me` | Bearer token | Verified `{ fullName, email, role, status }` profile |
| `GET /courses` | Public | `{ data: Course[] }`; accepts `keyword`, `category`, `level`, `sort` |
| `GET /courses/:courseId` | Public | `{ data: Course }`; published course |
| `GET /courses/:courseId/modules` | Public | `{ data: Module[] }`; published course overview |

## Enrollment and learning

| Method and path | Access | Contract used |
| --- | --- | --- |
| `GET /courses/me/enrollments` | Learner | `{ data: Enrollment[] }` for the authenticated learner |
| `POST /courses/:courseId/enroll` | Learner | Create active enrollment; duplicate active enrollment returns 409 |
| `DELETE /courses/:courseId/enroll` | Learner | Cancel the authenticated learner's active enrollment |
| `GET /courses/:courseId/progress` | Learner with active enrollment | Ordered modules and progress; resource metadata is limited to `_id`, title, type, order and completion, and locked modules return no resource entries |
| `GET /courses/:courseId/resume` | Learner with active enrollment | Next uncompleted resource |
| `GET /resources/:resourceId/content` | Learner with active enrollment and unlocked module | Text/link/media metadata; previous modules must be complete |
| `GET /resources/:resourceId/download` | Learner with active enrollment and unlocked module | File response; previous modules must be complete |
| `POST /resources/:resourceId/complete` | Learner with active enrollment | Idempotent resource completion and updated progress; prior modules must be complete |

## Trainer studio

| Method and path | Access | Contract used |
| --- | --- | --- |
| `GET /trainer/courses` | Trainer | Trainer-owned courses |
| `GET /trainer/courses/:courseId/modules` | Trainer/admin; owner check for trainer | Modules for the owned course, including draft courses |
| `GET /trainer/courses/:courseId/learners` | Trainer | Enrolled learners for the trainer-owned course |
| `GET /trainer/courses/:courseId/learners/:learnerId/progress` | Trainer/admin | Learner progression |
| `POST /courses` | Trainer/admin | Create course; trainer ownership is set by the server |
| `PATCH /courses/:courseId` | Trainer/admin | Update course; ownership is enforced |
| `PATCH /courses/:courseId/publish` | Trainer/admin | Publish; ownership is enforced |
| `PATCH /courses/:courseId/unpublish` | Trainer/admin | Return course to draft; ownership is enforced |
| `POST /courses/:courseId/modules` | Trainer/admin | Create ordered module; ownership is enforced |
| `PATCH /modules/:moduleId`, `DELETE /modules/:moduleId` | Trainer/admin | Update/delete module; ownership is enforced |
| `GET /modules/:moduleId/resources` | Enrolled learner with module unlocked, course-owning trainer, or admin | Resource list includes safe metadata only; locked modules return 403 |
| `POST /modules/:moduleId/resources` | Trainer/admin | Create a text/link resource; ownership is enforced |
| `POST /modules/:moduleId/resources/upload` | Trainer/admin | Multipart `file`, `title`, `type`, `order`; ownership is enforced |
| `PATCH /resources/:resourceId`, `DELETE /resources/:resourceId` | Trainer/admin | Update/delete resource; ownership is enforced |

Uploads accept PDF, MP4, JPEG, PNG and WebP files up to 5 MiB. The server validates MIME type and resource type; the file chooser applies matching client-side filters. The browser only marks an upload successful after a valid API response.

The API service normalizes HTTP and network errors. A 401 from an authenticated, non-public endpoint invokes session expiry; a public endpoint 401 does not. A 403 preserves the session, and failed/invalid responses are not shown as successful writes. The draft-capable trainer modules endpoint is documented in the sibling backend's OpenAPI file.
