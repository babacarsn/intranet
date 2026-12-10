export function StatCard({ label, value, tone }: { label: string; value: string | number; tone?: "warn" }) {
  return (
    <div className="card flex flex-col gap-1.5 rounded-[20px] px-5 py-[18px]">
      <span className="text-[13px] font-semibold text-muted">{label}</span>
      <span className={`text-[26px] font-extrabold tracking-tight ${tone === "warn" ? "text-[#B45309]" : "text-ink"}`}>{value}</span>
    </div>
  );
}
