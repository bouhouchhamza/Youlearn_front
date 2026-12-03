import { useCallback, useState } from "react";
import { Link } from "react-router";
import { createCoursesApi } from "../services/api";
import Loader from "../components/Loader";
import ErrorBanner from "../components/ErrorBanner";
import useFetch from "../hooks/useFetch";

export default function PublicCoursesPage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [level, setLevel] = useState("");
  const [sort, setSort] = useState("createdAt");
  const fetchCourses = useCallback((signal) => {
    const api = createCoursesApi({ signal });
    return api.listPublished({ keyword: search, category, level, sort });
  }, [search, category, level, sort]);
  const { data, loading, error } = useFetch(fetchCourses);
  const courses = data || [];

  const categories = [...new Set(courses.map((course) => course.category).filter(Boolean))].sort();

  return (
    <main className="main-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">EDULEARN</p>
          <h1>Catalogue des cours</h1>
        </div>
        <Link className="primary" to="/login">Se connecter</Link>
      </div>
      <div className="filters">
        <div>
          <label htmlFor="course-search">Rechercher</label>
          <input id="course-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <div>
          <label htmlFor="course-category">Catégorie</label>
          <select id="course-category" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">Toutes les catégories</option>
            {categories.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="course-level">Niveau</label>
          <select id="course-level" value={level} onChange={(event) => setLevel(event.target.value)}>
            <option value="">Tous les niveaux</option>
            <option value="beginner">Débutant</option>
            <option value="intermediate">Intermédiaire</option>
            <option value="advanced">Avancé</option>
          </select>
        </div>
        <div>
          <label htmlFor="course-sort">Trier</label>
          <select id="course-sort" value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="createdAt">Plus récent</option>
            <option value="publishedAt">Récemment publié</option>
            <option value="popularity">Popularité</option>
          </select>
        </div>
      </div>
      <ErrorBanner message={error} />
      {loading && <Loader />}
      {!loading && !error && courses.length === 0 && (
        <div className="empty-state"><h2>Aucun cours trouvé</h2><p>Modifiez les critères de recherche.</p></div>
      )}
      <section className="course-grid" aria-label="Cours disponibles">
        {courses.map((course) => (
          <article className="panel course-card" key={course._id}>
            <div className="course-top">
              <span className="category">{course.category}</span>
              <span className="badge published">Publié</span>
            </div>
            <h2>{course.title}</h2>
            <p className="course-description">{course.description}</p>
            <p className="muted">{course.level}</p>
            <Link className="primary" to={`/courses/${course._id}`}>Voir le cours</Link>
          </article>
        ))}
      </section>
    </main>
  );
}
