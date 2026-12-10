"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut } from "lucide-react";
import { logout } from "@/app/connexion/actions";
import { initials } from "@/lib/format";

const ROLE_LABEL = { ADMIN: "Administrateur", MANAGER: "Responsable", MEMBER: "Collaborateur" } as const;


export function UserMenu({
  name,
  jobTitle,
  role,
}: {
  name: string;
  jobTitle: string | null;
  role: keyof typeof ROLE_LABEL;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex min-h-11 items-center gap-2.5 rounded-xl text-left"
      >
        <span className="grid size-[42px] sm:size-12 place-items-center rounded-full bg-white text-[15px] font-extrabold text-brand-600 ring-[3px] ring-white/25">
          {initials(name)}
        </span>
        <span className="hidden md:flex flex-col leading-tight">
          <span className="text-[15px] font-bold">{name}</span>
          <span className="text-xs text-brand-100/90">{ROLE_LABEL[role]}</span>
        </span>
        <ChevronDown className="hidden md:block size-4" strokeWidth={2} aria-hidden />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] z-30 w-64 rounded-2xl border border-line bg-white p-2 text-ink shadow-lift"
        >
          <div className="px-3 py-2.5">
            <p className="font-bold">{name}</p>
            <p className="text-sm text-muted">{jobTitle ?? ROLE_LABEL[role]}</p>
          </div>
          <form action={logout}>
            <button
              type="submit"
              role="menuitem"
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#B42318] hover:bg-[#FDECEC]"
            >
              <LogOut className="size-4" aria-hidden />
              Se déconnecter
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
