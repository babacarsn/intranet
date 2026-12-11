import Link from "next/link";

export default function NotFound() {
  return (
    <section className="card flex flex-col items-center gap-3 px-6 py-16 text-center">
      <p className="text-5xl font-extrabold text-brand-600">404</p>
      <h1 className="text-xl font-extrabold">Page introuvable</h1>
      <p className="max-w-md text-muted">Cette page n’existe pas ou vous n’y avez pas accès.</p>
      <Link href="/" className="btn-primary mt-3">Retour à l’accueil</Link>
    </section>
  );
}
