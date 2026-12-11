"use client";

import { useActionState } from "react";
import { ArrowRight, Lock, Mail } from "lucide-react";
import { login } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);

  return (
    <form action={action} className="flex flex-col gap-5">
      <div>
        <label htmlFor="email" className="label">Adresse e-mail</label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" aria-hidden />
          <input id="email" name="email" type="email" autoComplete="email" required defaultValue={state?.email} className="input pl-11" placeholder="vous@entreprise.sn" />
        </div>
      </div>
      <div>
        <label htmlFor="password" className="label">Mot de passe</label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" aria-hidden />
          <input id="password" name="password" type="password" autoComplete="current-password" required className="input pl-11" />
        </div>
      </div>
      {state?.error && (
        <p role="alert" className="rounded-xl bg-[#FDECEC] px-4 py-3 text-sm font-semibold text-[#B42318]">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-primary min-h-12 text-[15px]">
        {pending ? "Connexion…" : "Se connecter"}
        {!pending && <ArrowRight className="size-[18px]" strokeWidth={2.2} aria-hidden />}
      </button>
    </form>
  );
}
