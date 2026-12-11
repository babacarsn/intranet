"use client";

import { useActionState } from "react";
import { Check, X } from "lucide-react";
import type { WfFormState } from "../../actions";

export function DecisionForm({ action, isLast }: { action: (p: WfFormState, fd: FormData) => Promise<WfFormState>; isLast: boolean }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const commentError = state?.fieldErrors?.comment;

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <div>
        <label htmlFor="comment" className="label">Commentaire <span className="font-normal text-muted">(obligatoire pour rejeter)</span></label>
        <textarea
          id="comment"
          name="comment"
          rows={3}
          maxLength={2000}
          className={`input resize-y py-2.5 ${commentError ? "border-[#B42318]" : ""}`}
          aria-invalid={!!commentError}
          aria-describedby={commentError ? "err-comment" : undefined}
          placeholder="Votre avis, une condition, le motif d’un refus…"
        />
        {commentError && <p id="err-comment" className="mt-1.5 text-sm font-semibold text-[#B42318]">{commentError}</p>}
      </div>
      {state?.error && !commentError && <p role="alert" className="rounded-xl bg-[#FDECEC] px-3 py-2 text-sm font-semibold text-[#B42318]">{state.error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button type="submit" name="decision" value="reject" disabled={pending} className="btn border border-[#F3C7C7] bg-white text-[#B42318] hover:bg-[#FDECEC]">
          <X className="size-4" strokeWidth={2.5} aria-hidden />
          Rejeter
        </button>
        <button type="submit" name="decision" value="approve" disabled={pending} className="btn-primary">
          <Check className="size-4" strokeWidth={2.5} aria-hidden />
          {isLast ? "Valider" : "Valider l’étape"}
        </button>
      </div>
    </form>
  );
}
