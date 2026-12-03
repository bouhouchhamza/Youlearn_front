import { useEffect, useRef, useState } from "react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import Loader from "../components/Loader";
import ErrorBanner from "../components/ErrorBanner";
import CourseForm from "../components/CourseForm";
import { useAuth } from "../hooks/useAuth";
import { createCoursesApi } from "../services/api";

export default function TrainerStudio() {
  const { session, user, logout, expireSession } = useAuth();
  const [courses, setCourses] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [modules, setModules] = useState([]);
  const [resources, setResources] = useState({});
  const [learners, setLearners] = useState([]);
  const [editor, setEditor] = useState(null);
  const [editingModuleId, setEditingModuleId] = useState(null);
  const [editingResourceId, setEditingResourceId] = useState(null);
  const [editingResourceTitle, setEditingResourceTitle] = useState("");
  const [moduleForm, setModuleForm] = useState({ title: "", description: "", order: 1 });
  const [resourceForm, setResourceForm] = useState({ title: "", type: "text", url: "", content: "", order: 1 });
  const [selectedModule, setSelectedModule] = useState(null);
  const [uploadFile, setUploadFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [learnerDetails, setLearnerDetails] = useState("");
  const selectionController = useRef(null);

  const api = createCoursesApi({
    token: session.token,
    signal: session.controller.signal,
    onUnauthorized: () => expireSession(session),
  });

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const loadApi = createCoursesApi({
          token: session.token,
          signal: controller.signal,
          onUnauthorized: () => expireSession(session),
        });
        const data = await loadApi.trainerCourses();
        if (!cancelled) setCourses(data);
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
      selectionController.current?.abort();
    };
  }, [expireSession, session]);

  async function selectCourse(course) {
    selectionController.current?.abort();
    const controller = new AbortController();
    selectionController.current = controller;
    const selectionApi = createCoursesApi({
      token: session.token,
      signal: controller.signal,
      onUnauthorized: () => expireSession(session),
    });
    setSelectedCourse(course);
    setSelectedModule(null);
    setEditingModuleId(null);
    setEditingResourceId(null);
    setModuleForm({ title: "", description: "", order: 1 });
    setModules([]);
    setResources({});
    setLearners([]);
    setError("");
    setDetailLoading(true);
    try {
      const moduleData = await selectionApi.trainerModules(course._id);
      const [learnerData, ...resourceLists] = await Promise.all([
        selectionApi.courseLearners(course._id),
        ...moduleData.map((module) => selectionApi.getResources(module._id)),
      ]);
      if (controller.signal.aborted) return;
      setModules(moduleData);
      setLearners(learnerData);
      const resourceData = Object.fromEntries(moduleData.map((module, index) => [
        module._id,
        resourceLists[index],
      ]));
      setResources(resourceData);
      setModuleForm({ title: "", description: "", order: moduleData.length + 1 });
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.message);
    } finally {
      if (!controller.signal.aborted) setDetailLoading(false);
    }
  }

  async function saveCourse(values, id) {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const saved = await api.save(values, id);
      setCourses((current) => id
        ? current.map((item) => item._id === saved._id ? saved : item)
        : [saved, ...current]);
      setSelectedCourse((current) => current?._id === saved._id ? saved : current);
      setEditor(null);
      setSuccess(id ? "Cours modifié." : "Cours créé.");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveModule(event) {
    event.preventDefault();
    if (!selectedCourse) return;
    setBusy(true);
    setError("");
    try {
      const values = {
        ...moduleForm,
        title: moduleForm.title.trim(),
        description: moduleForm.description.trim(),
        order: Number(moduleForm.order),
      };
      if (!values.title) throw new Error("Le titre du module est obligatoire.");
      if (editingModuleId) {
        await api.updateModule(editingModuleId, values);
      } else {
        await api.createModule(selectedCourse._id, values);
      }
      const data = await api.trainerModules(selectedCourse._id);
      setModules(data);
      setModuleForm({ title: "", description: "", order: data.length + 1 });
      setEditingModuleId(null);
      setSuccess(editingModuleId ? "Module modifié." : "Module ajouté.");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function reorderModule(module, order) {
    setBusy(true);
    setError("");
    try {
      await api.updateModule(module._id, { order: Number(order) });
      const data = await api.trainerModules(selectedCourse._id);
      setModules(data);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  function editModule(module) {
    setEditingModuleId(module._id);
    setModuleForm({
      title: module.title,
      description: module.description || "",
      order: module.order,
    });
  }

  function cancelModuleEdit() {
    setEditingModuleId(null);
    setModuleForm({ title: "", description: "", order: modules.length + 1 });
  }

  async function saveResourceTitle(event) {
    event.preventDefault();
    if (!selectedModule || !editingResourceId) return;
    const title = editingResourceTitle.trim();
    if (!title) {
      setError("Le titre de la ressource est obligatoire.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.updateResource(editingResourceId, { title });
      const data = await api.getResources(selectedModule._id);
      setResources((current) => ({ ...current, [selectedModule._id]: data }));
      setEditingResourceId(null);
      setEditingResourceTitle("");
      setSuccess("Ressource modifiée.");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteModule(module) {
    setBusy(true);
    setError("");
    try {
      await api.deleteModule(module._id);
      setModules((current) => current.filter((item) => item._id !== module._id));
      if (selectedModule?._id === module._id) setSelectedModule(null);
      if (editingModuleId === module._id) cancelModuleEdit();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveResource(event) {
    event.preventDefault();
    if (!selectedModule || editingResourceId) return;
    if (!resourceForm.title.trim()) {
      setError("Le titre de la ressource est obligatoire.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (["pdf", "video", "image"].includes(resourceForm.type)) {
        const supportedMimeTypes = {
          pdf: ["application/pdf"],
          video: ["video/mp4"],
          image: ["image/jpeg", "image/png", "image/webp"],
        };
        if (!uploadFile) throw new Error("Choisissez un fichier à ajouter.");
        if (!supportedMimeTypes[resourceForm.type].includes(uploadFile.type)) {
          throw new Error("Type de fichier non pris en charge.");
        }
        if (uploadFile.size > 5 * 1024 * 1024) {
          throw new Error("Le fichier ne doit pas dépasser 5 Mo.");
        }
        const form = new FormData();
        form.append("file", uploadFile);
        form.append("title", resourceForm.title.trim());
        form.append("type", resourceForm.type);
        form.append("order", String(resourceForm.order));
        await api.uploadResource(selectedModule._id, form);
      } else {
        await api.createResource(selectedModule._id, {
          ...resourceForm,
          title: resourceForm.title.trim(),
          order: Number(resourceForm.order),
        });
      }
      const data = await api.getResources(selectedModule._id);
      setResources((current) => ({ ...current, [selectedModule._id]: data }));
      setResourceForm({ title: "", type: "text", url: "", content: "", order: data.length + 1 });
      setUploadFile(null);
      setSuccess("Ressource ajoutée.");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteResource(resource) {
    setBusy(true);
    setError("");
    try {
      await api.deleteResource(resource._id);
      setResources((current) => ({
        ...current,
        [selectedModule._id]: (current[selectedModule._id] || []).filter((item) => item._id !== resource._id),
      }));
      if (editingResourceId === resource._id) {
        setEditingResourceId(null);
        setEditingResourceTitle("");
      }
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  function editResource(resource) {
    setEditingResourceId(resource._id);
    setEditingResourceTitle(resource.title);
  }

  async function changeCourseStatus(course, status) {
    setBusy(true);
    setError("");
    try {
      const saved = status === "archived"
        ? await api.save({ ...course, status }, course._id)
        : await api.changePublication(course._id, status === "published");
      setCourses((current) => current.map((item) => item._id === saved._id ? saved : item));
      setSelectedCourse(saved);
      setSuccess(status === "archived" ? "Cours archivé." : status === "published" ? "Cours publié." : "Cours dépublié.");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function showLearnerProgress(item) {
    if (!item.learner?._id) return;
    setBusy(true);
    setError("");
    try {
      const data = await api.learnerProgress(selectedCourse._id, item.learner._id);
      setLearnerDetails(`${item.learner.fullName || "Apprenant"} : ${data.progress || 0}% (${data.completedCount || 0}/${data.totalResources || 0} ressources)`);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  const visibleCourses = courses.filter((course) => !statusFilter || course.status === statusFilter);

  return (
    <div className="app-shell">
      <Header profile={user} onLogout={logout} label="Studio formateur" />
      <main className="main-content">
        <div className="page-heading">
          <div><p className="eyebrow">TRAINER STUDIO</p><h1>Mes cours</h1></div>
          <button className="primary" onClick={() => setEditor({ course: null })}>+ Nouveau cours</button>
        </div>
        <ErrorBanner message={error} />
        {success && <p className="success-banner" role="status">{success}</p>}
        {loading && <Loader />}
        {!loading && !error && visibleCourses.length === 0 && (
          <div className="empty-state"><h2>Aucun cours trouvé</h2><p>Modifiez le filtre ou créez un cours.</p></div>
        )}
        {editor && (
          <CourseForm
            key={editor.course?._id || "new"}
            course={editor.course}
            busy={busy}
            onSave={saveCourse}
            onCancel={() => setEditor(null)}
          />
        )}
        <div className="filters">
          <div>
            <label htmlFor="trainer-status">Statut</label>
            <select id="trainer-status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="">Tous</option>
              <option value="draft">Brouillon</option>
              <option value="published">Publié</option>
              <option value="archived">Archivé</option>
            </select>
          </div>
        </div>
        <div className="course-grid">
          {visibleCourses.map((course) => (
            <article className="panel course-card" key={course._id}>
              <div className="course-top"><span className="category">{course.category}</span><span className={"badge " + course.status}>{course.status}</span></div>
              <h2>{course.title}</h2>
              <p className="course-description">{course.description}</p>
              <div className="actions">
                <button onClick={() => selectCourse(course)}>Construire</button>
                <button onClick={() => setEditor({ course })}>Modifier</button>
                {course.status !== "published"
                  ? <button disabled={busy} onClick={() => changeCourseStatus(course, "published")}>Publier</button>
                  : <button disabled={busy} onClick={() => changeCourseStatus(course, "draft")}>Dépublier</button>}
                {course.status !== "archived" && <button disabled={busy} onClick={() => changeCourseStatus(course, "archived")}>Archiver</button>}
              </div>
            </article>
          ))}
        </div>
        {selectedCourse && (
          <section className="panel" style={{ marginTop: 24 }}>
            <h2>Construction : {selectedCourse.title}</h2>
            <form onSubmit={saveModule}>
              <h3>{editingModuleId ? "Modifier le module" : "Ajouter un module"}</h3>
              <label htmlFor="module-title">Titre</label>
              <input id="module-title" required value={moduleForm.title} onChange={(event) => setModuleForm({ ...moduleForm, title: event.target.value })} />
              <label htmlFor="module-description">Description</label>
              <textarea id="module-description" value={moduleForm.description} onChange={(event) => setModuleForm({ ...moduleForm, description: event.target.value })} />
              <label htmlFor="module-order">Ordre</label>
              <input id="module-order" type="number" min="1" required value={moduleForm.order} onChange={(event) => setModuleForm({ ...moduleForm, order: event.target.value })} />
              <div className="actions">
                <button className="primary" disabled={busy}>{editingModuleId ? "Enregistrer le module" : "Ajouter le module"}</button>
                {editingModuleId && <button type="button" disabled={busy} onClick={cancelModuleEdit}>Annuler</button>}
              </div>
            </form>
            {detailLoading && <Loader label="Chargement du cours…" />}
            {!detailLoading && !error && modules.length === 0 && <p>Aucun module. Ajoutez le premier module ci-dessus.</p>}
            {modules.map((module) => (
              <article className="panel" key={module._id} style={{ marginTop: 16 }}>
                <div className="actions" style={{ justifyContent: "space-between" }}>
                  <h3>{module.title}</h3>
                  <input aria-label={`Ordre ${module.title}`} type="number" min="1" defaultValue={module.order} onBlur={(event) => reorderModule(module, event.target.value)} style={{ maxWidth: 90 }} />
                  <button onClick={() => {
                    setSelectedModule(module);
                    setEditingResourceId(null);
                    setEditingResourceTitle("");
                    setResourceForm({
                      title: "",
                      type: "text",
                      url: "",
                      content: "",
                      order: (resources[module._id] || []).length + 1,
                    });
                  }}>Gérer les ressources</button>
                  <button onClick={() => editModule(module)}>Modifier</button>
                  <button className="danger" disabled={busy} onClick={() => deleteModule(module)}>Supprimer</button>
                </div>
              </article>
            ))}
            {selectedModule && (
              <section className="panel" style={{ marginTop: 16 }}>
                <h3>Ressources : {selectedModule.title}</h3>
                {!detailLoading && !error && (resources[selectedModule._id] || []).length === 0 && (
                  <p>Aucune ressource dans ce module.</p>
                )}
                {(resources[selectedModule._id] || []).map((resource) => (
                  <div className="actions" key={resource._id} style={{ justifyContent: "space-between", marginBottom: 8 }}>
                    <span>{resource.title} ({resource.type})</span>
                    <button onClick={() => editResource(resource)}>Modifier</button>
                    <button className="danger" disabled={busy} onClick={() => deleteResource(resource)}>Supprimer</button>
                  </div>
                ))}
                {editingResourceId && (
                  <form onSubmit={saveResourceTitle}>
                    <h4>Modifier la ressource</h4>
                    <label htmlFor="edit-resource-title">Titre</label>
                    <input
                      id="edit-resource-title"
                      required
                      value={editingResourceTitle}
                      onChange={(event) => setEditingResourceTitle(event.target.value)}
                    />
                    <div className="actions">
                      <button className="primary" disabled={busy}>Enregistrer la ressource</button>
                      <button type="button" disabled={busy} onClick={() => {
                        setEditingResourceId(null);
                        setEditingResourceTitle("");
                      }}>Annuler</button>
                    </div>
                  </form>
                )}
                {!editingResourceId && <form onSubmit={saveResource}>
                  <label htmlFor="resource-title">Titre</label>
                  <input id="resource-title" required value={resourceForm.title} onChange={(event) => setResourceForm({ ...resourceForm, title: event.target.value })} />
                  <label htmlFor="resource-type">Type</label>
                  <select id="resource-type" value={resourceForm.type} onChange={(event) => setResourceForm({ ...resourceForm, type: event.target.value })}>
                    <option value="text">Article</option>
                    <option value="link">Lien externe</option>
                    <option value="pdf">PDF</option>
                    <option value="video">Vidéo</option>
                    <option value="image">Image</option>
                  </select>
                  {resourceForm.type === "link" && <>
                    <label htmlFor="resource-url">URL</label>
                    <input id="resource-url" type="url" required value={resourceForm.url} onChange={(event) => setResourceForm({ ...resourceForm, url: event.target.value })} />
                  </>}
                  {resourceForm.type === "text" && <>
                    <label htmlFor="resource-content">Contenu</label>
                    <textarea id="resource-content" required value={resourceForm.content} onChange={(event) => setResourceForm({ ...resourceForm, content: event.target.value })} />
                  </>}
                  {["pdf", "video", "image"].includes(resourceForm.type) && (
                    <><label htmlFor="resource-file">Fichier</label><input id="resource-file" type="file" accept={resourceForm.type === "pdf" ? ".pdf,application/pdf" : resourceForm.type === "video" ? ".mp4,video/mp4" : ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"} onChange={(event) => setUploadFile(event.target.files?.[0] || null)} /></>
                  )}
                  <label htmlFor="resource-order">Ordre</label>
                  <input id="resource-order" type="number" min="1" required value={resourceForm.order} onChange={(event) => setResourceForm({ ...resourceForm, order: event.target.value })} />
                  <button className="primary" disabled={busy}>Ajouter la ressource</button>
                </form>}
              </section>
            )}
            <h3>Apprenants inscrits</h3>
            {!detailLoading && !error && learners.length === 0 ? <p>Aucun apprenant inscrit.</p> : null}
            {learners.length > 0 && (
              <ul>{learners.map((item) => (
                <li key={item._id}>
                  {item.learner?.fullName || "Apprenant"} — {item.progress || 0}%
                  <button disabled={busy} onClick={() => showLearnerProgress(item)}>Voir le détail</button>
                </li>
              ))}</ul>
            )}
            {learnerDetails && <p className="success-banner" role="status">{learnerDetails}</p>}
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
