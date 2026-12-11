"use client";

import { useState } from "react";
import { Ban } from "lucide-react";
import { SubmitButton } from "@/app/(app)/courriers/submit-button";

export function CancelRequest({ action }: { action: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className="btn-secondary w-full text-[#B42318]">
        <Ban className="size-4" aria-hidden />
        Annuler ma demande
      </button>
    );
  }
  return (
    <div role="alertdialog" aria-labelledby="cancel-title" className="card flex flex-col gap-3 border-[#F3C7C7] bg-[#FDF5F5] p-4">
      <p id="cancel-title" className="text-sm font-semibold text-[#7A1A12]">Annuler cette demande ? Les valideurs ne pourront plus la traiter.</p>
      <div className="flex gap-2">
        <button type="button" onClick={() => setConfirming(false)} className="btn-secondary flex-1">Non</button>
        <form action={action} className="flex-1">
          <SubmitButton className="btn w-full bg-[#B42318] text-white hover:bg-[#912018]">Oui, annuler</SubmitButton>
        </form>
      </div>
    </div>
  );
}
