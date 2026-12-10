import type { Metadata } from "next";
import { getModule } from "@/lib/modules";
import { canManage, requireModule } from "@/lib/session";
import { ModuleHero } from "@/components/module-hero";
import { listOrgUsers } from "../data";
import { NewCourrierForm } from "./new-courrier-form";

export const metadata: Metadata = { title: "Enregistrer un courrier" };

export default async function NewCourrierPage() {
  const { user } = await requireModule("courriers");
  const users = canManage(user)
    ? await listOrgUsers(user.orgId)
    : [{ id: user.id, name: user.name ?? "Moi", jobTitle: null }];
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dakar" }).format(new Date());

  return (
    <>
      <ModuleHero
        module={getModule("courriers")!}
        trail={[{ label: "Gestion des courriers", href: "/courriers" }, { label: "Nouveau courrier" }]}
      />
      <section className="card mx-auto w-full max-w-3xl p-6 md:p-8">
        <h2 className="text-xl font-extrabold">Enregistrer un courrier</h2>
        <p className="mb-6 mt-1 text-sm text-muted">La référence est attribuée automatiquement à l’enregistrement.</p>
        <NewCourrierForm users={users} today={today} />
      </section>
    </>
  );
}
