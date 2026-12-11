"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Upload } from "lucide-react";
import type { FormState } from "./actions";

export function AttachmentUpload({ action }: { action: (prev: FormState, fd: FormData) => Promise<FormState> }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  const [localError, setLocalError] = useState<string>();

  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-2">
      <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line-strong px-3 text-sm font-bold text-brand-700 hover:border-brand-500 hover:bg-brand-50/50 has-[:disabled]:opacity-60">
        <Upload className="size-4" aria-hidden />
        {pending ? "Envoi en cours…" : "Ajouter des fichiers"}
        <input
          type="file"
          name="files"
          multiple
          disabled={pending}
          accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"
          className="sr-only"
          onChange={(e) => {
            const files = Array.from(e.currentTarget.files ?? []);
            const tooBig = files.find((f) => f.size > 10 * 1024 * 1024);
            if (tooBig) {
              setLocalError(`« ${tooBig.name} » dépasse 10 Mo.`);
              e.currentTarget.value = "";
              return;
            }
            setLocalError(undefined);
            if (files.length) e.currentTarget.form?.requestSubmit();
          }}
        />
      </label>
      <p className="text-center text-xs text-muted">PDF, image ou Word · 10 Mo max par fichier</p>
      {(localError ?? state?.error) && <p role="alert" className="rounded-lg bg-[#FDECEC] px-3 py-2 text-sm font-semibold text-[#B42318]">{localError ?? state?.error}</p>}
    </form>
  );
}
