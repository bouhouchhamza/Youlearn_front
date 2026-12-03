# Proposed Brief 2 Jira stories

Jira access/backlog visibility was not available during this task. The following are exact proposed stories and acceptance criteria for manual backlog comparison. They are not Jira IDs, and this file does not claim that Jira was changed.

## Stories implemented in the current work

### B2-01 — Restore authenticated sessions and route users by role

**User story:** As a registered learner, trainer or administrator, I want my verified session and requested page restored after refresh so I can continue safely.

**Acceptance criteria**

- Login obtains a token and then a valid `/auth/me` profile before storing a session.
- Refreshing a protected route verifies the session before rendering it.
- Invalid/expired authorization clears the session and redirects to login; temporary verification failures do not delete the stored token.
- Successful login returns to the requested internal route; external redirects are rejected.
- A 403 does not log the user out, and logout aborts session requests and removes the token.

### B2-02 — Enroll in courses and progress through unlocked modules

**User story:** As a learner, I want to enroll or cancel enrollment and continue a course in order so my progress is accurate.

**Acceptance criteria**

- A learner can enroll in a published course and cancel their own active enrollment.
- A repeated active enrollment returns a conflict and cannot create a duplicate record, including concurrent attempts.
- The learner dashboard shows active enrollments and an honest loading, error or empty state.
- Course progress identifies completed, in-progress and locked modules.
- Resource reads and completion requests for a locked module are rejected by the backend; completing previous modules unlocks the next one.
- Empty modules do not permanently block later modules.

### B2-03 — Manage trainer-owned courses and learning content

**User story:** As a trainer, I want to create and maintain my courses and their ordered learning content.

**Acceptance criteria**

- A trainer can list only their own courses and create/edit/publish/unpublish them.
- A trainer can list and create modules while a course is still a draft, then edit, reorder and delete modules.
- A trainer can create, edit and delete resources using dedicated forms, not browser prompts.
- Requests against another trainer's course are rejected by the backend.
- The studio displays loading, error, empty and success states without discarding failed form input.

### B2-04 — Upload supported learning resources

**User story:** As a trainer, I want to attach supported files to course resources.

**Acceptance criteria**

- PDF, MP4, JPEG, PNG and WebP files up to 5 MiB upload as multipart `FormData`.
- Client file selection matches the server-supported MIME types; the server validates file/resource type and course ownership.
- Invalid upload responses are shown as errors, and a successful message appears only after a valid server response.

### B2-05 — Document and verify the Brief 2 frontend/API

**User story:** As a maintainer, I want clear route, auth, hooks and API contracts plus repeatable tests.

**Acceptance criteria**

- README, environment example, routing/auth/hooks/API documentation and test plan match the implementation.
- Frontend tests, lint and production build pass.
- The safe integration harness uses a random test database, verifies learner/trainer API flows and cleans only its test data.

## Backlog candidates requiring scope confirmation

The earlier audit recorded these gaps, but the official Brief 2 source and Jira backlog were not supplied here. Confirm whether they are in scope before scheduling:

### B2-F01 — Administer users

**User story:** As an administrator, I want to list, inspect, create and update users without exposing password hashes.

**Acceptance criteria**

- Authenticated admin-only endpoints provide stable list, detail, create and update contracts.
- Responses never include plaintext passwords or password hashes.
- Role assignment, self-disable and last-admin rules are explicit and enforced server-side.
- Pagination/filtering and 400/401/403/404/409 response shapes are documented and tested.

### B2-F02 — Load every course status for administration

**User story:** As an administrator, I want to load all course statuses so drafts and archived courses remain manageable after refresh.

**Acceptance criteria**

- An admin-only endpoint returns published, draft and archived courses with a stable empty-list envelope.
- Trainers continue to see only courses they own.
- Unauthorized roles cannot retrieve draft/archived records.
- The frontend replaces session-only draft caching with the real response and tests refresh behavior.
