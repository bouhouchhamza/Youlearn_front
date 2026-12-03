import { useCallback } from "react";
import { Link } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { createCoursesApi } from "../services/api";
import Loader from "../components/Loader";
import ErrorBanner from "../components/ErrorBanner";
import useFetch from "../hooks/useFetch";

export default function LearnerDashboard() {
  const { session, expireSession } = useAuth();
  const fetchEnrollments = useCallback((signal) => {
    const api = createCoursesApi({
      token: session.token,
      signal,
      onUnauthorized: () => expireSession(session),
    });
    return api.myEnrollments();
  }, [expireSession, session]);
  const { data, loading, error } = useFetch(fetchEnrollments);
  const enrollments = data || [];

  return (
    <section>
      <h2>Mes cours</h2>
      <ErrorBanner message={error} />
      {loading && <Loader />}
      {!loading && !error && enrollments.length === 0 && (
        <div className="empty-state"><h2>Aucune inscription</h2><p>Explorez le <Link to="/courses">catalogue</Link>.</p></div>
      )}
      <div className="course-grid">
        {enrollments.map((item) => (
          <article className="panel course-card" key={item._id}>
            <h3>{item.course?.title || "Cours"}</h3>
            <p>Progression : {item.progress || 0}%</p>
            <div className="actions">
              <Link className="primary" to={`/learn/${item.course?._id || item.courseId}`}>Continuer</Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
