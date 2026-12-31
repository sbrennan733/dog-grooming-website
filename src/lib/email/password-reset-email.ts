import { businessInfo } from "@/data/business";
import type { EmailMessage } from "./mailer";
import { escapeHtml } from "./escape-html";

export function buildPasswordResetEmail(input: {
  to: string;
  name: string;
  resetUrl: string;
  validForMinutes: number;
}): EmailMessage {
  const { to, name, resetUrl, validForMinutes } = input;
  const business = businessInfo.name;
  const firstName = name.trim().split(/\s+/)[0] || "there";

  const intro = `We were asked to reset the password for your ${business} account. To choose a new one, open this link:`;
  const outro = `The link works once and is valid for ${validForMinutes} minutes. If you didn't ask for this, you can ignore this email and your password stays the same.`;

  const text = [`Hi ${firstName},`, "", intro, "", resetUrl, "", outro, "", business].join("\n");

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#fdf8fa;font-family:Arial,Helvetica,sans-serif;color:#2a2730;">
    <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px;">
      <h1 style="margin:0 0 16px;font-size:22px;color:#0b7885;">Reset your password</h1>
      <p style="margin:0 0 16px;line-height:1.5;">Hi ${escapeHtml(firstName)},</p>
      <p style="margin:0 0 20px;line-height:1.5;">${escapeHtml(intro)}</p>
      <p style="margin:0 0 20px;"><a href="${escapeHtml(resetUrl)}" style="display:inline-block;background:#0b7885;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:999px;">Choose a new password</a></p>
      <p style="margin:0;line-height:1.5;">${escapeHtml(outro)}</p>
    </div>
  </body>
</html>`;

  return { to, subject: `Reset your ${business} password`, text, html };
}
