# Brief 2 architecture

The frontend is React/Vite in JavaScript and JSX. `BrowserRouter` and nested route guards provide the public, learner and trainer route groups. `AuthProvider` restores a session from `sessionStorage`; `useAuth` exposes the verified profile and auth actions. `createCoursesApi` centralizes HTTP contracts, and `useFetch` handles cancellable reads.

Public pages provide course discovery/details. Learner pages provide enrollment and progression. Trainer Studio uses trainer-only endpoints for owned courses, including draft module authoring. Server authorization remains mandatory; the UI is not a security boundary.

Read the detailed notes:

- [Routing architecture](routing.md)
- [Authentication and Context](auth-context.md)
- [Hooks](hooks.md)
- [API endpoint contract](api-contract.md)
- [Test plan](test-plan.md)
