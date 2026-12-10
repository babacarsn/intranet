const TZ = "Africa/Dakar";

export function formatLongDate(d: Date) {
  const s = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ }).format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function formatDate(d: Date) {
  return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: TZ }).format(d);
}

export function formatDateTime(d: Date) {
  return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(d);
}

export function formatTime(d: Date) {
  return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(d);
}

export function dayParts(d: Date) {
  const weekday = new Intl.DateTimeFormat("fr-FR", { weekday: "short", timeZone: TZ }).format(d).replace(".", "").toUpperCase();
  const day = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", timeZone: TZ }).format(d);
  const month = new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: TZ }).format(d).replace(".", "");
  return { weekday, day, month: month.charAt(0).toUpperCase() + month.slice(1) };
}

export function timeAgo(d: Date, now = new Date()) {
  const diff = Math.round((now.getTime() - d.getTime()) / 1000);
  if (diff < 60) return "À l’instant";
  const min = Math.round(diff / 60);
  if (min < 60) return `Il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `Il y a ${h} h`;
  const days = Math.round(h / 24);
  if (days === 1) return "Hier";
  if (days < 30) return `Il y a ${days} jours`;
  return formatDate(d);
}

export function greeting(now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat("fr-FR", { hour: "numeric", hour12: false, timeZone: TZ }).format(now));
  return hour >= 18 || hour < 4 ? "Bonsoir" : "Bonjour";
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
