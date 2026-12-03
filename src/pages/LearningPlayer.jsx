import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import Header from "../components/Header";
import Footer from "../components/Footer";
import Loader from "../components/Loader";
import ErrorBanner from "../components/ErrorBanner";
import { useAuth } from "../hooks/useAuth";
import { createCoursesApi } from "../services/api";
import useFetch from "../hooks/useFetch";

export default function LearningPlayer() {
  const { courseId, moduleId } = useParams();
  const navigate = useNavigate();
  const { session, user, logout, expireSession } = useAuth();
  const [selectedResource, setSelectedResource] = useState(null);
  const [resourceContent, setResourceContent] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const fetchProgress = useCallback((signal) => {
    const api = createCoursesApi({
      token: session.token,
      signal,
      onUnauthorized: () => expireSession(session),
    });
    return api.courseProgress(courseId);
  }, [courseId, expireSession, session]);
  const { data: progress, loading, error, refetch } = useFetch(fetchProgress);

  useEffect(() => {
    if (!progress || moduleId) return;
    const firstAvailable = progress.modules.find((module) => module.status === "in-progress")
      || progress.modules.find((module) => module.status !== "locked");
    if (firstAvailable) {
      navigate(`/learn/${courseId}/modules/${firstAvailable._id}`, { replace: true });
    }
  }, [courseId, moduleId, navigate, progress]);

  async function openResource(resource) {
    setBusy(true);
    setActionError("");
    setSelectedResource(resource);
    setResourceContent(null);
    try {
      const api = createCoursesApi({
        token: session.token,
        signal: session.controller.signal,
        onUnauthorized: () => expireSession(session),
      });
      const content = await api.getResourceContent(resource._id);
      setResourceContent(content);
    } catch (failure) {
      setActionError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function markComplete(resource) {
    setBusy(true);
    setActionError("");
    try {
      const api = createCoursesApi({
        token: session.token,
        signal: session.controller.signal,
        onUnauthorized: () => expireSession(session),
      });
      await api.completeResource(resource._id);
      refetch();
    } catch (failure) {
      setActionError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function downloadResource(resource) {
    setBusy(true);
    setActionError("");
    try {
      const api = createCoursesApi({
        token: session.token,
        signal: session.controller.signal,
        onUnauthorized: () => expireSession(session),
      });
      const blob = await api.downloadResource(resource._id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = resource.title || "resource";
      link.click();
      URL.revokeObjectURL(url);
    } catch (failure) {
      setActionError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="app-shell"><Header profile={user} onLogout={logout} label="Apprentissage" /><main className="main-content"><Loader /></main></div>;
  }

  if (!progress) {
    return (
      <div className="app-shell">
        <Header profile={user} onLogout={logout} label="Apprentissage" />
        <main className="main-content">
          <ErrorBanner message={error || "Impossible de charger votre progression."} />
          <button onClick={refetch}>Réessayer</button>
          <Link to="/dashboard">Retour au tableau de bord</Link>
        </main>
      </div>
    );
  }

  const selectedModule = progress.modules.find((item) => item._id === moduleId);

  return (
    <div className="app-shell">
      <Header profile={user} onLogout={logout} label="Apprentissage" />
      <div className="workspace">
        <aside className="sidebar">
          <p className="eyebrow">MODULES</p>
          <nav aria-label="Modules du cours">
            {progress.modules.map((item) => (
              <Link
                key={item._id}
                to={item.status === "locked" ? "#" : `/learn/${courseId}/modules/${item._id}`}
                onClick={(event) => item.status === "locked" && event.preventDefault()}
                aria-current={item._id === moduleId ? "page" : undefined}
              >
                {item.title} — {item.status}
              </Link>
            ))}
          </nav>
          <p>Progression : {progress.progress || 0}%</p>
        </aside>
        <main className="main-content">
          <ErrorBanner message={actionError || error} />
          {moduleId && !selectedModule && <ForbiddenPlayer />}
          {moduleId && selectedModule?.status === "locked" && <ForbiddenPlayer />}
          {!moduleId && progress.modules.length === 0 && (
            <div className="empty-state"><h1>Aucun module disponible</h1><p>Ce cours ne contient pas encore de modules.</p></div>
          )}
          {selectedModule && selectedModule.status !== "locked" && (
            <>
              <div className="page-heading">
                <div><p className="eyebrow">MODULE</p><h1>{selectedModule.title}</h1></div>
                <Link to="/dashboard">Mon tableau de bord</Link>
              </div>
              {selectedModule.description && <p>{selectedModule.description}</p>}
              {selectedModule.resources.length === 0 && <p>Ce module ne contient aucune ressource.</p>}
              {selectedModule.resources.map((resource) => (
                <article className="panel" key={resource._id} style={{ marginBottom: 16 }}>
                  <div className="actions" style={{ justifyContent: "space-between" }}>
                    <h2>{resource.title}</h2>
                    <span className={"badge " + (resource.completed ? "published" : "")}>
                      {resource.completed ? "Terminée" : "À faire"}
                    </span>
                  </div>
                  <button disabled={busy} onClick={() => openResource(resource)}>Afficher la ressource</button>
                  {(resource.type === "pdf" || resource.type === "video" || resource.type === "image") && (
                    <button disabled={busy} onClick={() => downloadResource(resource)}>Télécharger / ouvrir</button>
                  )}
                  <button
                    className="primary"
                    disabled={busy || resource.completed}
                    onClick={() => markComplete(resource)}
                  >
                    {resource.completed ? "Terminée" : "Marquer comme terminée"}
                  </button>
                </article>
              ))}
              {selectedResource && resourceContent && (
                <section className="panel" aria-label="Contenu de la ressource">
                  <h2>{selectedResource.title}</h2>
                  {selectedResource.type === "text" && <p>{resourceContent.content}</p>}
                  {selectedResource.type === "link" && resourceContent.url && (
                    <a href={resourceContent.url} target="_blank" rel="noreferrer">Ouvrir le lien externe</a>
                  )}
                  {selectedResource.type === "video" && resourceContent.url && (
                    <video controls src={resourceContent.url} style={{ maxWidth: "100%" }} />
                  )}
                  {selectedResource.type === "image" && resourceContent.url && (
                    <img src={resourceContent.url} alt={selectedResource.title} style={{ maxWidth: "100%" }} />
                  )}
                  {selectedResource.type === "pdf" && <p>Utilisez le bouton de téléchargement sécurisé.</p>}
                </section>
              )}
            </>
          )}
        </main>
      </div>
      <Footer />
    </div>
  );
}

function ForbiddenPlayer() {
  return (
    <main>
      <h1>Module verrouillé</h1>
      <p>Terminez les modules précédents pour accéder à celui-ci.</p>
    </main>
  );
}
