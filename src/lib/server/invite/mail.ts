import "server-only";
import { createTransport } from "nodemailer";
import { siteAddress } from "@/lib/site";

const { MAIL_USER, MAIL_PASSWORD, MAIL_HOST = "smtp.gmail.com", MAIL_FROM = MAIL_USER } = process.env;

// Google shows app passwords in four groups, and the gaps between them come along when one is copied.
const password = MAIL_HOST === "smtp.gmail.com" ? MAIL_PASSWORD?.replace(/\s/g, "") : MAIL_PASSWORD;

async function send(email: string, code: string): Promise<void> {
  // The code sits after the #, which browsers keep to themselves, so it is not written to any server's log.
  const link = `${siteAddress()}/invite#${code}`;
  const transport = createTransport({ host: MAIL_HOST, port: 465, secure: true, auth: { user: MAIL_USER, pass: password }, connectionTimeout: 10_000, socketTimeout: 15_000 });
  await transport.sendMail({
    from: { name: "Storied IT", address: MAIL_FROM! },
    to: email,
    subject: "Your Storied IT invite",
    text: `Here is your invite code:\n\n${code}\n\nOpen ${link} and choose "Let me in". The code works once, and that browser stays unlocked afterwards.\n\nIf you did not ask for this, you can ignore it.`,
    html: `<div style="background:#000;color:#fff;font-family:-apple-system,Helvetica,Arial,sans-serif;padding:48px 24px;text-align:center"><p style="font-size:22px;font-weight:700;margin:0 0 32px">Storied IT</p><p style="color:#b8b8bd;margin:0 0 12px">Your invite code</p><p style="font-size:28px;font-weight:700;letter-spacing:2px;margin:0 0 32px">${code}</p><p style="margin:0 0 32px"><a href="${link}" style="background:#fff;color:#000;border-radius:999px;padding:14px 28px;text-decoration:none;font-weight:600">Open Storied IT</a></p><p style="color:#8e8e93;font-size:14px;margin:0">The code works once, and that browser stays unlocked afterwards.<br>If you did not ask for this, you can ignore it.</p></div>`,
  });
}

export const mailer = MAIL_USER && MAIL_PASSWORD ? send : null;
