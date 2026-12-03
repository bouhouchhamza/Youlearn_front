import { Link } from "react-router";

export default function NotFoundPage() {
  return (
    <main className="panel unsupported">
      <p className="eyebrow">404</p>
      <h1>Page introuvable</h1>
      <p>La page demandée n’existe pas.</p>
      <Link to="/courses">Retour au catalogue</Link>
    </main>
  );
}
