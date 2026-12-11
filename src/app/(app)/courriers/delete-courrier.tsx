"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { SubmitButton } from "./submit-button";

/** Suppression en deux temps : un premier clic demande confirmation dans la page. */
export function DeleteCourrier({ action, reference }: { action: () => Promise<void>; reference: string }) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className="btn border border-[#F3C7C7] bg-white text-[#B42318] hover:bg-[#FDECEC]">
        <Trash2 className="size-4" aria-hidden />
        Supprimer
      </button>
    );
  }
  return (
    <div role="alertdialog" aria-labelledby="del-title" className="flex w-full flex-col gap-3 rounded-2xl border border-[#F3C7C7] bg-[#FDF5F5] p-4">
      <p id="del-title" className="text-sm font-semibold text-[#7A1A12]">
        Supprimer définitivement {reference}, ses pièces jointes et son historique ? Cette action est irréversible.
      </p>
      <div className="flex gap-2">
        <button type="button" onClick={() => setConfirming(false)} className="btn-secondary flex-1">Annuler</button>
        <form action={action} className="flex-1">
          <SubmitButton className="btn w-full bg-[#B42318] text-white hover:bg-[#912018]">Supprimer</SubmitButton>
        </form>
      </div>
    </div>
  );
}
