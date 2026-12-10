import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function SectionTitle({
  id,
  icon,
  title,
  linkLabel,
  href,
  size = "md",
}: {
  id?: string;
  icon?: React.ReactNode;
  title: string;
  linkLabel?: string;
  href?: string;
  size?: "sm" | "md";
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 id={id} className={`flex items-center gap-3 font-extrabold text-ink ${size === "md" ? "text-[19px] md:text-2xl" : "text-lg md:text-[21px]"}`}>
        {icon}
        {title}
      </h2>
      {linkLabel && href && (
        <Link href={href} className="flex items-center gap-1.5 whitespace-nowrap text-[13px] font-semibold text-brand-600 hover:text-brand-800 md:text-[15px]">
          {linkLabel}
          <ArrowRight className="size-4" strokeWidth={2} aria-hidden />
        </Link>
      )}
    </div>
  );
}
