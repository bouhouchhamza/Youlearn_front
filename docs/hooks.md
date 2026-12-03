# Frontend hooks

## `useAuth`

`useAuth()` reads `AuthContext`. It throws a clear error if called outside `AuthProvider`. Use it for verified session/profile state and auth actions rather than reading browser storage in page components.

## `useFetch`

`useFetch(fetcher)` is for read operations. `fetcher` receives an `AbortSignal` and should be memoized with `useCallback` so its dependencies are explicit. The hook returns `{ data, loading, error, refetch }`; it aborts the prior request when the fetcher changes or the component unmounts and ignores results from inactive requests.

```jsx
const loadCourses = useCallback(
  (signal) => createCoursesApi({ signal }).listPublished({ category }),
  [category],
);
const { data, loading, error, refetch } = useFetch(loadCourses);
```

Use the returned state for visible loading/error/empty states. Use `refetch()` after a successful mutation. Keep writes in explicit submit/click handlers so rendering or changing a filter does not accidentally submit data.
