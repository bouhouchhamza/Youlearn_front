import { Navigate } from "react-router";
import { useAuth } from "../hooks/useAuth";

export default function RoleGuard({ role, children }) {
  const { user } = useAuth();
  if (!user) return null;
  if (user.role !== role) return <Navigate to="/403" replace />;
  return children;
}
