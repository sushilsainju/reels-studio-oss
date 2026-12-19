import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { env } from "./env";

export type Mail = { to: string; subject: string; text: string; html: string };
type Transport = (mail: Mail) => Promise<void>;

let override: Transport | null = null;
let ses: SESv2Client | null = null;

/** Test seam: route every mail to `t` (null restores the configured driver). */
export function setMailTransport(t: Transport | null) {
  override = t;
}

async function sendWithSes(mail: Mail) {
  ses ??= new SESv2Client({ region: env.mail.region });
  await ses.send(new SendEmailCommand({
    FromEmailAddress: env.mail.from,
    Destination: { ToAddresses: [mail.to] },
    Content: {
      Simple: {
        Subject: { Data: mail.subject, Charset: "UTF-8" },
        Body: { Text: { Data: mail.text, Charset: "UTF-8" }, Html: { Data: mail.html, Charset: "UTF-8" } },
      },
    },
  }));
}

async function sendWithResend(mail: Mail) {
  if (!env.mail.resendKey) throw new Error("MAIL_DRIVER=resend needs RESEND_API_KEY");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${env.mail.resendKey}`, "content-type": "application/json" },
    body: JSON.stringify({ from: env.mail.from, to: [mail.to], subject: mail.subject, text: mail.text, html: mail.html }),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(`Resend refused the email (${res.status}): ${body.message ?? res.statusText}`);
  }
}

export async function sendMail(mail: Mail): Promise<void> {
  if (override) return override(mail);
  if (env.mail.driver === "resend") return sendWithResend(mail);
  if (env.mail.driver === "ses") return sendWithSes(mail);
  console.log(`[mail] to ${mail.to}: ${mail.subject}\n${mail.text}`);
}
