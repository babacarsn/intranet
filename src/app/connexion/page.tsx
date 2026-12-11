import type { Metadata } from "next";
import Image from "next/image";
import { Building2 } from "lucide-react";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Connexion" };

export default function LoginPage() {
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      {/* Panneau visuel */}
      <section className="relative hidden overflow-hidden bg-brand-900 text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Image src="/images/hero.jpg" alt="" fill priority className="object-cover opacity-60" sizes="55vw" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-brand-900 via-brand-900/60 to-brand-900/20" />
        <div className="relative flex items-center gap-3">
          <Building2 className="size-10 text-brand-200" strokeWidth={1.7} aria-hidden />
          <span className="text-2xl font-extrabold">Intranet</span>
        </div>
        <div className="relative max-w-md">
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">
            Toutes les applications de l’entreprise, au même endroit.
          </h1>
          <p className="mt-4 text-lg text-brand-100">
            Courriers, documents, RH, finance… une seule connexion pour tout votre travail.
          </p>
        </div>
      </section>

      {/* Formulaire */}
      <section className="flex flex-col">
        <div className="band rounded-b-[32px] px-6 pb-10 pt-8 text-white lg:hidden">
          <div className="flex items-center gap-2.5">
            <Building2 className="size-8 text-brand-200" strokeWidth={1.7} aria-hidden />
            <span className="text-xl font-extrabold">Intranet</span>
          </div>
          <p className="mt-6 text-2xl font-extrabold leading-snug">Bienvenue sur votre intranet</p>
        </div>
        <div className="flex flex-1 items-center justify-center px-6 py-10">
          <div className="w-full max-w-sm">
            <h2 className="text-3xl font-extrabold tracking-tight">Connexion</h2>
            <p className="mb-8 mt-2 text-muted">Connectez-vous avec votre compte professionnel.</p>
            <LoginForm />
            <p className="mt-8 text-center text-sm text-muted">
              Mot de passe oublié ? Contactez l’administrateur de votre entreprise.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
