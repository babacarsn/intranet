"use client";

import Link from "next/link";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="card flex flex-col items-center gap-3 px-6 py-16 text-center">
      <h1 className="text-xl font-extrabold">Une erreur est survenue</h1>
      <p className="max-w-md text-muted">L’action n’a pas pu aboutir. Réessayez ; si le problème continue, contactez votre administrateur.</p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={reset} className="btn-primary">Réessayer</button>
        <Link href="/" className="btn-secondary">Retour à l’accueil</Link>
      </div>
    </section>
  );
}
