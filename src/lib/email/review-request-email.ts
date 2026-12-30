import { businessInfo } from "@/data/business";
import type { EmailMessage } from "./mailer";
import { escapeHtml } from "./escape-html";

interface ReviewRequestInput {
  to: string;
  customerName: string;
  dogName: string;
  // Link to the customer's account page, if the site address is known.
  accountUrl?: string;
}

// Sent once, when the owner marks a groom completed. It goes to every
// customer and asks for honest feedback: only inviting happy customers, or
// only asking for good reviews, is not allowed.
export function buildReviewRequestEmail(input: ReviewRequestInput): EmailMessage {
  const { to, customerName, dogName, accountUrl } = input;

  const business = businessInfo.name;
  const firstName = customerName.trim().split(/\s+/)[0] || "there";
  // A line break in a dog's name must not end up in the subject line.
  const dog = dogName.replace(/\s+/g, " ").trim();

  const subject = `How was ${dog}'s groom?`.slice(0, 150);
  const intro = `Thank you for bringing ${dog} to ${business}. We'd love to hear how it went, good or bad.`;
  const how = accountUrl
    ? "Log in to your account and choose Leave a review under the booking:"
    : "Log in on our website, open My account and choose Leave a review under the booking.";
  const outro =
    "It only takes a minute, and we only send this once for each visit.";

  const text = [
    `Hi ${firstName},`,
    "",
    intro,
    "",
    how,
    ...(accountUrl ? [accountUrl] : []),
    "",
    outro,
    "",
    business,
  ].join("\n");

  const button = accountUrl
    ? `<p style="margin:0 0 20px;"><a href="${escapeHtml(accountUrl)}" style="display:inline-block;background:#0b7885;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:999px;">Leave a review</a></p>`
    : "";

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#fdf8fa;font-family:Arial,Helvetica,sans-serif;color:#2a2730;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px;">
      <h1 style="margin:0 0 16px;font-size:22px;color:#0b7885;">${escapeHtml(subject)}</h1>
      <p style="margin:0 0 16px;line-height:1.5;">Hi ${escapeHtml(firstName)},</p>
      <p style="margin:0 0 16px;line-height:1.5;">${escapeHtml(intro)}</p>
      <p style="margin:0 0 20px;line-height:1.5;">${escapeHtml(how)}</p>
      ${button}
      <p style="margin:0;line-height:1.5;">${escapeHtml(outro)}</p>
    </div>
  </body>
</html>`;

  return { to, subject, text, html };
}
