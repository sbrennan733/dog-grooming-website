import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";
import { businessInfo } from "@/data/business";
import { sendViaGraph } from "./microsoft-graph";

export interface EmailAttachment {
  filename: string;
  contentType: string;
  content: Uint8Array;
}

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
  // Where replies should go. Defaults to the business email.
  replyTo?: string;
  attachments?: EmailAttachment[];
}

async function sendViaSmtp(message: EmailMessage): Promise<void> {
  const port = Number(process.env.SMTP_PORT ?? 465);
  const secure = port === 465;

  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    // On the STARTTLS ports (e.g. 587) refuse to continue unencrypted, so
    // credentials and message content are never sent in the clear.
    requireTLS: !secure && process.env.SMTP_REQUIRE_TLS !== "false",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const from =
    process.env.EMAIL_FROM ||
    `"${businessInfo.name}" <${process.env.SMTP_USER}>`;

  // Some services (e.g. Resend) use a fixed word as the SMTP user name, so it
  // can't double as the sender address. Fail with a clear reason rather than
  // letting the service reject the message.
  if (!process.env.EMAIL_FROM && !process.env.SMTP_USER?.includes("@")) {
    throw new Error(
      "EMAIL_FROM must be set: the SMTP user name is not an email address, so there is no sender address to use."
    );
  }

  await transport.sendMail({
    from,
    // Replies go to the business inbox even if the sending account differs.
    replyTo: message.replyTo ?? businessInfo.contact.email,
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
    attachments: message.attachments?.map((attachment) => ({
      filename: attachment.filename,
      contentType: attachment.contentType,
      content: Buffer.from(attachment.content),
    })),
  });
}

// Development convenience: with no SMTP settings, "send" by writing the
// email to .dev-mail/ so the whole flow can be tried without real
// credentials or emailing anyone.
async function writeToDevOutbox(message: EmailMessage): Promise<void> {
  const directory = path.join(process.cwd(), ".dev-mail");
  await mkdir(directory, { recursive: true });

  const safeRecipient = message.to.replace(/[^a-zA-Z0-9@._-]/g, "_");
  const file = path.join(directory, `${Date.now()}-${safeRecipient}.txt`);

  await writeFile(
    file,
    `To: ${message.to}\nSubject: ${message.subject}\n\n${message.text}\n`,
    "utf8"
  );

  // Attachments are saved next to the email so they can be opened.
  for (const attachment of message.attachments ?? []) {
    const safeName = attachment.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
    await writeFile(`${file}.${safeName}`, attachment.content);
  }

  console.log(`[email] SMTP not configured, wrote "${message.subject}" to ${file}`);
}

export type EmailTransport = "graph" | "smtp" | "outbox" | "none";

// Emails to the business itself (signed consent forms, contact messages)
// only ever go to the owner's own inbox, so they stay on her Outlook sender
// and the customer's details are not passed to a second company. Emails to
// customers go through the SMTP service (Resend) when it is set up, because
// it sends from the website's own domain, which Gmail and others trust more
// than an Outlook address linking to a different domain.
export function chooseTransport(
  to: string,
  env: Partial<Record<string, string>> = process.env
): EmailTransport {
  const graph = Boolean(env.MS_CLIENT_ID && env.MS_REFRESH_TOKEN);
  const smtp = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);

  if (env.EMAIL_MODE === "outbox" && env.NODE_ENV !== "production") {
    return "outbox";
  }

  const toBusiness =
    to.trim().toLowerCase() === businessInfo.contact.email.toLowerCase();

  const order: EmailTransport[] = toBusiness
    ? ["graph", "smtp"]
    : ["smtp", "graph"];

  for (const transport of order) {
    if (transport === "graph" && graph) return "graph";
    if (transport === "smtp" && smtp) return "smtp";
  }

  return env.NODE_ENV !== "production" ? "outbox" : "none";
}

export async function sendEmail(message: EmailMessage): Promise<void> {
  // EMAIL_MODE=outbox forces the local outbox folder even when real email is
  // configured, so development and tests can never email real people.
  const transport = chooseTransport(message.to);

  if (transport === "outbox") {
    await writeToDevOutbox(message);
    return;
  }

  if (transport === "graph") {
    await sendViaGraph(
      {
        clientId: process.env.MS_CLIENT_ID!,
        refreshToken: process.env.MS_REFRESH_TOKEN!,
      },
      message
    );
    return;
  }

  if (transport === "smtp") {
    await sendViaSmtp(message);
    return;
  }

  // Fail loudly: silently dropping verification emails would leave
  // customers stuck with no way to know why.
  throw new Error(
    "Email is not configured. Set SMTP_HOST, SMTP_USER and SMTP_PASS (for customer emails) and MS_CLIENT_ID and MS_REFRESH_TOKEN (for the business inbox), see .env.example."
  );
}
