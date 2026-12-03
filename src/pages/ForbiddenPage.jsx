import { Link } from "react-router";

export default function ForbiddenPage() {
  return (
    <main className="panel unsupported">
      <p className="eyebrow">403</p>
      <h1>Accès refusé</h1>
      <p>Votre rôle ne vous autorise pas à consulter cette page.</p>
      <Link to="/courses">Retour au catalogue</Link>
    </main>
  );
}
