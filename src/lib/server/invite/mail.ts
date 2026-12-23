import "server-only";
import { createTransport } from "nodemailer";
import { siteAddress } from "@/lib/site";
import { inviteEmail } from "./email";

const { MAIL_USER, MAIL_PASSWORD, MAIL_HOST = "smtp.gmail.com", MAIL_FROM = MAIL_USER } = process.env;

// Google shows app passwords in four groups, and the gaps between them come along when one is copied.
const password = MAIL_HOST === "smtp.gmail.com" ? MAIL_PASSWORD?.replace(/\s/g, "") : MAIL_PASSWORD;

async function send(email: string, code: string): Promise<void> {
  const transport = createTransport({ host: MAIL_HOST, port: 465, secure: true, auth: { user: MAIL_USER, pass: password }, connectionTimeout: 10_000, socketTimeout: 15_000 });
  await transport.sendMail({ from: { name: "Storied IT", address: MAIL_FROM! }, to: email, ...inviteEmail(code, siteAddress()) });
}

export const mailer = MAIL_USER && MAIL_PASSWORD ? send : null;
