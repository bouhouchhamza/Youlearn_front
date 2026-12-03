import { Routes, Route, Navigate } from "react-router";
import LoginPage from "./pages/LoginPage";
import AdminLayout from "./layouts/AdminLayout";
import LearnerLayout from "./layouts/LearnerLayout";
import PublicCoursesPage from "./pages/PublicCoursesPage";
import CourseDetailsPage from "./pages/CourseDetailsPage";
import LearningPlayer from "./pages/LearningPlayer";
import TrainerStudio from "./pages/TrainerStudio";
import NotFoundPage from "./pages/NotFoundPage";
import ForbiddenPage from "./pages/ForbiddenPage";
import ProtectedRoute from "./components/ProtectedRoute";
import RoleGuard from "./components/RoleGuard";
import Loader from "./components/Loader";
import { useAuth } from "./hooks/useAuth";
import { createCoursesApi } from "./services/api";

export default function App() {
  const { session, login, logout, expireSession, notice, loading } = useAuth();
  const coursesApi = session
    ? createCoursesApi({
        token: session.token,
        signal: session.controller.signal,
        onUnauthorized: () => expireSession(session),
      })
    : null;

  if (loading) return <Loader label="Vérification de la session…" />;

  return (
    <Routes>
      <Route path="/" element={<Navigate to="/courses" replace />} />
      <Route path="/courses" element={<PublicCoursesPage />} />
      <Route path="/courses/:courseId" element={<CourseDetailsPage />} />
      <Route
        path="/login"
        element={session
          ? <Navigate to={session.profile.role === "learner" ? "/dashboard" : "/dashboard"} replace />
          : <LoginPage onLogin={login} notice={notice} />}
      />
      <Route element={<ProtectedRoute />}>
        <Route
          path="/dashboard"
          element={
            !session
              ? <Navigate to="/login" replace />
              : session.profile.role === "learner"
              ? <RoleGuard role="learner"><LearnerLayout profile={session.profile} onLogout={logout} /></RoleGuard>
              : session?.profile.role === "trainer"
                ? <Navigate to="/trainer/courses" replace />
                : <AdminLayout profile={session.profile} onLogout={logout} coursesApi={coursesApi} />
          }
        />
        <Route
          path="/trainer/courses"
          element={<RoleGuard role="trainer"><TrainerStudio /></RoleGuard>}
        />
        <Route
          path="/learn/:courseId"
          element={<RoleGuard role="learner"><LearningPlayer /></RoleGuard>}
        />
        <Route
          path="/learn/:courseId/modules/:moduleId"
          element={<RoleGuard role="learner"><LearningPlayer /></RoleGuard>}
        />
      </Route>
      <Route path="/403" element={<ForbiddenPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
