# Brief 2 demonstration notes

## Suggested walkthrough

1. Open `/courses` and demonstrate the public catalog filters, loading/error handling and course detail route.
2. Sign in as a learner. Show refresh restoration through `/auth/me`, course enrollment, duplicate protection, cancellation and the active enrollment list.
3. Open `/learn/:courseId`. Attempt a later module directly before completing the previous one; verify the UI blocks it and the API returns 403 for locked resource access/completion. Complete the first module and show the next unlock.
4. Sign in as a trainer. Create a draft course, open its studio, add/edit/reorder modules and add/edit resources. Show PDF, MP4 or supported-image upload via multipart `FormData`.
5. Demonstrate that another trainer cannot read or modify the course, and show learner progress from trainer studio.
6. Exercise login return navigation, `/403`, `*`/404, logout and a simulated 401/403. Explain that client guards improve UX but backend checks authorize all data.

## State and props

`AuthProvider` owns the verified session at the common root. Pages use `useAuth` for identity and auth actions. `useFetch` owns read state and abort cleanup; explicit event handlers own writes. Forms keep controlled inputs locally and only update displayed collections after a validated API response.

## Scope and truthful reporting

The frontend's unit tests are simulated API tests; they are not evidence of production data. `npm run test:integration` exercises the adjacent API with a randomly named isolated database. Jira was not accessible; proposed stories and acceptance criteria are in [jira-tickets.md](jira-tickets.md). Historical delivery notes are in [delivery.md](delivery.md).
