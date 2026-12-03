import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { createCoursesApi } from "../services/api";
import Loader from "../components/Loader";
import ErrorBanner from "../components/ErrorBanner";

export default function CourseDetailsPage() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const { session, isAuthenticated, user, expireSession } = useAuth();
  const [course, setCourse] = useState(null);
  const [modules, setModules] = useState([]);
  const [enrollment, setEnrollment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const api = createCoursesApi(session ? {
          token: session.token,
          signal: controller.signal,
          onUnauthorized: () => expireSession(session),
        } : {});
        const courseData = await api.get(courseId);
        const moduleData = await api.getModules(courseId);
        let enrollmentData = null;
        if (isAuthenticated && user?.role === "learner") {
          const enrollments = await api.myEnrollments();
          enrollmentData = enrollments.find((item) =>
            String(item.course?._id || item.courseId || "") === String(courseId));
        }
        if (!cancelled) {
          setCourse(courseData);
          setModules(moduleData);
          setEnrollment(enrollmentData || null);
        }
      } catch (failure) {
        if (!cancelled) setError(failure.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [courseId, expireSession, isAuthenticated, session, user]);

  async function enroll() {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/courses/${courseId}` } });
      return;
    }
    setBusy(true);
    setError("");
    try {
      const api = createCoursesApi({
        token: session.token,
        signal: session.controller.signal,
        onUnauthorized: () => expireSession(session),
      });
      await api.enroll(courseId);
      const enrollments = await api.myEnrollments();
      setEnrollment(enrollments.find((item) =>
        String(item.course?._id || item.courseId || "") === String(courseId)) || { courseId });
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function cancelEnrollment() {
    setBusy(true);
    setError("");
    try {
      const api = createCoursesApi({
        token: session.token,
        signal: session.controller.signal,
        onUnauthorized: () => expireSession(session),
      });
      await api.cancelEnrollment(courseId);
      setEnrollment(null);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <main className="main-content"><Loader /></main>;

  return (
    <main className="main-content">
      <Link to="/courses">← Retour au catalogue</Link>
      <ErrorBanner message={error} />
      {course && (
        <article className="panel" style={{ marginTop: 24 }}>
          <p className="eyebrow">{course.category}</p>
          <h1>{course.title}</h1>
          <p>{course.description}</p>
          <p className="muted">Niveau : {course.level}</p>
          {course.trainer?.fullName && <p className="muted">Formateur : {course.trainer.fullName}</p>}
          {Array.isArray(course.prerequisites) && course.prerequisites.length > 0 && (
            <>
              <h2>Prérequis</h2>
              <ul>{course.prerequisites.map((item) => <li key={item}>{item}</li>)}</ul>
            </>
          )}
          {modules.length > 0 && (
            <>
              <h2>Programme</h2>
              <ol>
                {modules.map((module) => <li key={module._id}>{module.title}</li>)}
              </ol>
            </>
          )}
          <div className="actions">
            {!isAuthenticated && <button className="primary" disabled={busy} onClick={enroll}>Se connecter pour s’inscrire</button>}
            {isAuthenticated && user?.role === "learner" && !enrollment && (
              <button className="primary" disabled={busy} onClick={enroll}>{busy ? "Inscription…" : "S’inscrire"}</button>
            )}
            {isAuthenticated && user?.role === "learner" && enrollment && (
              <>
                <Link className="primary" to={`/learn/${courseId}`}>Continuer l’apprentissage</Link>
                <button disabled={busy} onClick={cancelEnrollment}>{busy ? "Annulation…" : "Annuler l’inscription"}</button>
              </>
            )}
          </div>
        </article>
      )}
    </main>
  );
}
