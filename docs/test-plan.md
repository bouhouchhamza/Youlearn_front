# Brief 2 test plan

## Automated frontend checks

Run from the frontend root:

```sh
npm run lint
npm test
npm run build
```

Vitest/Testing Library tests cover service error handling, protected roles and page interactions, fetch-hook refetch/cleanup, session restoration/logout, multipart request headers and API shapes.

## Real API integration

```sh
npm run test:integration
```

Requires MongoDB on `127.0.0.1:27017` and dependencies in `../lms-api`. The test uses a random database name and random JWT secret; temporary users have hashed passwords. It verifies auth profiles, trainer ownership, module management on drafts, enrollment and duplicate/cancel behavior, locked module reads/completions, progression unlocks, PDF/MP4/image multipart uploads, publish/unpublish and selected HTTP errors. It uses the log email driver. The `finally` block removes test upload files and drops only the generated database.

Do not run the backend repository's default Jest suite against a shared or valuable database without first confirming its configured `lms_test_db` is disposable. The suite connects to that fixed database.

## Browser checks

`npm run test:browser` requires Microsoft Edge and uses the integration setup. Inspect failures separately from unit tests; viewport checks do not constitute a full accessibility or cross-browser audit.

## Manual acceptance checks

1. Refresh a protected learner/trainer URL with a valid `eduLearn_token`; verify `/auth/me` restores the session and leaves the intended route open.
2. Refresh with an invalid token; verify login is shown. Simulate a 403 and verify the session remains.
3. Enroll, attempt a duplicate, cancel, and enroll again.
4. Try to request and complete a resource in a later module before finishing all previous modules; expect 403. Finish prior modules and confirm the next unlocks.
5. As a trainer, create a draft course, create/edit/reorder/delete modules, add/edit/delete resources, upload each supported file class, and inspect learner progress. Verify another trainer receives 403 for the course.
6. Confirm loading, error, empty and retry states, and that form values remain after failed writes.
