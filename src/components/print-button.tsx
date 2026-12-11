"use client";

import { Printer } from "lucide-react";

export function PrintButton({ label = "Imprimer / PDF", className = "btn-secondary" }: { label?: string; className?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={className}>
      <Printer className="size-4" aria-hidden />
      {label}
    </button>
  );
}
