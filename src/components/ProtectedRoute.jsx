import { Navigate, Outlet, useLocation } from "react-router";
import Loader from "./Loader";
import { useAuth } from "../hooks/useAuth";

export default function ProtectedRoute() {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loader label="Vérification de la session…" />;
  if (!isAuthenticated) {
    return <Navigate
      to="/login"
      replace
      state={{ from: { pathname: location.pathname, search: location.search, hash: location.hash } }}
    />;
  }
  return <Outlet />;
}
