// Export Excel du registre des courriers (mêmes filtres que la page Registre).
import ExcelJS from "exceljs";
import { auth } from "@/auth";
import { getAccessibleModules } from "@/lib/session";
import { formatDate } from "@/lib/format";
import { listForRegister } from "@/app/(app)/courriers/data";
import { parseFilters, type SearchParams } from "@/app/(app)/courriers/filters";
import { CHANNEL_LABEL, DIRECTION_LABEL, STATUS_META, TYPE_LABEL } from "@/app/(app)/courriers/status-meta";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return new Response("Non connecté", { status: 401 });
  const user = session.user;
  if (!(await getAccessibleModules(user)).some((m) => m.key === "courriers")) return new Response("Introuvable", { status: 404 });

  const sp = Object.fromEntries(new URL(req.url).searchParams) as SearchParams;
  const { filters, params } = parseFilters(sp);
  const rows = await listForRegister(user, { ...filters, status: undefined, overdue: false });

  const wb = new ExcelJS.Workbook();
  wb.creator = "Intranet";
  wb.created = new Date();
  const ws = wb.addWorksheet("Registre", {
    views: [{ state: "frozen", ySplit: 1 }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 },
  });
  ws.columns = [
    { header: "N°", key: "n", width: 6 },
    { header: "Date", key: "date", width: 12 },
    { header: "Référence", key: "ref", width: 15 },
    { header: "Sens", key: "sens", width: 10 },
    { header: "Correspondant", key: "corr", width: 28 },
    { header: "Réf. correspondant", key: "ext", width: 18 },
    { header: "Objet", key: "objet", width: 42 },
    { header: "Type", key: "type", width: 14 },
    { header: "Mode", key: "mode", width: 18 },
    { header: "Service", key: "service", width: 20 },
    { header: "Affecté à", key: "affecte", width: 20 },
    { header: "Échéance", key: "echeance", width: 12 },
    { header: "Statut", key: "statut", width: 12 },
  ];
  rows.forEach((r, i) =>
    ws.addRow({
      n: i + 1,
      date: formatDate(r.receivedAt),
      ref: r.reference,
      sens: DIRECTION_LABEL[r.direction],
      corr: r.correspondent,
      ext: r.externalReference ?? "",
      objet: r.subject,
      type: TYPE_LABEL[r.type],
      mode: CHANNEL_LABEL[r.channel],
      service: r.department?.name ?? "",
      affecte: r.assignee?.name ?? "",
      echeance: r.dueAt ? formatDate(r.dueAt) : "",
      statut: STATUS_META[r.status].label,
    }),
  );
  const header = ws.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F8A65" } };
  header.alignment = { vertical: "middle" };
  header.height = 22;
  ws.getColumn("objet").alignment = { wrapText: true, vertical: "top" };
  ws.autoFilter = { from: "A1", to: "M1" };

  const buf = await wb.xlsx.writeBuffer();
  const name = `registre-courriers_${params.du ?? "debut"}_${params.au ?? "aujourdhui"}.xlsx`;
  return new Response(new Uint8Array(buf as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
