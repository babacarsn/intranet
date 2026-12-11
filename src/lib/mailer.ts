// Envoi d'e-mails. Sans configuration SMTP, les messages sont écrits dans les logs
// (pratique en développement). Les erreurs d'envoi ne bloquent jamais l'action de l'utilisateur.
import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

let transporter: Transporter | null | undefined;

function getTransporter() {
  if (transporter !== undefined) return transporter;
  const host = process.env.SMTP_HOST;
  transporter = host
    ? nodemailer.createTransport({
        host,
        port: Number(process.env.SMTP_PORT ?? 587),
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
      })
    : null;
  return transporter;
}

const escape = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

export async function sendMail(to: string, subject: string, text: string, link?: string) {
  const t = getTransporter();
  const url = link ? new URL(link, process.env.APP_URL ?? "http://localhost:3000").toString() : undefined;
  if (!t) {
    console.info(`[e-mail simulé] À : ${to} · ${subject}${url ? ` · ${url}` : ""}`);
    return;
  }
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#0e1a35;max-width:520px">
  <p style="font-size:18px;font-weight:bold;margin:0 0 12px">${escape(subject)}</p>
  <p style="margin:0 0 20px;line-height:1.5">${escape(text)}</p>
  ${url ? `<a href="${escape(url)}" style="display:inline-block;background:#0f8a65;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Ouvrir dans l’intranet</a>` : ""}
  <p style="margin:28px 0 0;font-size:12px;color:#55617a">Message automatique de votre intranet.</p>
</div>`;
  await t.sendMail({ from: process.env.MAIL_FROM ?? "Intranet <no-reply@localhost>", to, subject, text: url ? `${text}\n\n${url}` : text, html });
}
