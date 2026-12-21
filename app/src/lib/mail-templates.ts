import { BRAND_NAME } from "./brand";
import type { Mail } from "./mail";

type Copy = { ne: string[]; en: string[]; button: string };

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

function build(to: string, subject: string, url: string, copy: Copy): Mail {
  const text = [...copy.ne, "", ...copy.en, "", url, "", `— ${BRAND_NAME}`].join("\n");
  const para = (s: string) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.5">${escapeHtml(s)}</p>`;
  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#f6f4ef;font-family:'Noto Sans Devanagari',Arial,sans-serif;color:#1d1b16">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:12px;padding:28px">
<p style="margin:0 0 20px;font-weight:700;font-size:18px">${escapeHtml(BRAND_NAME)}</p>
${copy.ne.map(para).join("\n")}
<hr style="border:0;border-top:1px solid #e6e1d6;margin:16px 0">
${copy.en.map(para).join("\n")}
<p style="margin:24px 0"><a href="${escapeHtml(url)}" style="display:inline-block;background:#1d1b16;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600">${escapeHtml(copy.button)}</a></p>
<p style="margin:0;font-size:12px;color:#6b665b;word-break:break-all">${escapeHtml(url)}</p>
</div></body></html>`;
  return { to, subject, text, html };
}

export function verifyEmailMail(to: string, name: string, url: string): Mail {
  return build(to, "इमेल पुष्टि गर्नुहोस् / Confirm your email", url, {
    ne: [`नमस्ते ${name},`, `${BRAND_NAME} मा खाता खोल्नुभएकोमा धन्यवाद। तलको लिंक खोलेर आफ्नो इमेल पुष्टि गर्नुहोस्।`],
    en: [`Hi ${name},`, `Thanks for signing up for ${BRAND_NAME}. Open the link below to confirm your email.`],
    button: "इमेल पुष्टि गर्नुहोस् / Confirm email",
  });
}

export function resetPasswordMail(to: string, name: string, url: string): Mail {
  return build(to, "पासवर्ड रिसेट / Reset your password", url, {
    ne: [
      `नमस्ते ${name},`,
      `${BRAND_NAME} को पासवर्ड बदल्न तलको लिंक खोल्नुहोस्। लिंक एक घण्टा मात्र चल्छ। तपाईंले अनुरोध गर्नुभएको होइन भने यो इमेल बेवास्ता गर्नुहोस्।`,
    ],
    en: [
      `Hi ${name},`,
      `Open the link below to choose a new ${BRAND_NAME} password. It works for 1 hour. If you didn't ask for this, ignore this email.`,
    ],
    button: "नयाँ पासवर्ड / New password",
  });
}
