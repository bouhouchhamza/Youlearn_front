# Authentication and Context

`AuthProvider` in `src/context/AuthProvider.jsx` owns authentication state and wraps the router tree. `AuthContext` exposes:

- `session`: the verified token, profile and session `AbortController`, or `null`.
- `user` and `token`: convenience values from the verified session.
- `isAuthenticated` and `loading`.
- `login(credentials)`, `logout()` and `expireSession(session)`.
- `notice` for a session-restoration problem.

## Login and restoration

1. Login posts credentials to `/api/auth/login`.
2. The returned token is verified with `/api/auth/me`.
3. Only after both calls succeed is the token stored under `eduLearn_token` in `sessionStorage`.
4. On refresh, the provider reads that token, calls `/api/auth/me`, and builds the session from the returned profile. The UI never trusts a role submitted by the browser.
5. Invalid/expired authorization removes the token. A network/server verification failure keeps it so a later reload can retry.

`sessionStorage` is tab-scoped persistence, not memory-only storage. Passwords and backend secrets are never persisted by the frontend.

## Logout and HTTP errors

Logout removes the token, aborts the session controller and removes protected route content. Authenticated API calls provide `expireSession`; on 401 it clears that same session and lets protected routing return to login. A 403 reports forbidden access but does not log the user out. Effect-owned requests also have their own abort signal and are cancelled on cleanup.
