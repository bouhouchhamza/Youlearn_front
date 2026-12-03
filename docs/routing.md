# Routing architecture

The application uses `BrowserRouter` in `src/main.jsx` and a route tree in `src/App.jsx`. Public pages are not nested under an auth guard. A pathless route wraps the learner and trainer pages with `ProtectedRoute`, which renders an `Outlet` only after session restoration succeeds.

| Route | Guard | Page |
| --- | --- | --- |
| `/` | None | Redirects to `/courses` |
| `/courses` | None | Public catalog |
| `/courses/:courseId` | None | Course details and learner enrollment actions |
| `/login` | None | Login; authenticated users are redirected |
| `/dashboard` | Authenticated | Learner dashboard, trainer redirect, or admin layout |
| `/learn/:courseId` | Authenticated + learner | Learning player entry |
| `/learn/:courseId/modules/:moduleId` | Authenticated + learner | Dynamic module route |
| `/trainer/courses` | Authenticated + trainer | Trainer Studio |
| `/403` | None | Forbidden page |
| `*` | None | Not-found page |

`ProtectedRoute` preserves the internal pathname, query and fragment in router state. After successful login the destination is restored, with external/protocol-relative values rejected. `RoleGuard` sends authenticated users with the wrong role to `/403`. The server remains authoritative for every API operation.

The learning player loads course progression and uses module IDs in nested URLs. Locked modules cannot be selected in the UI, and their content/completion endpoints also enforce sequential access on the backend.
