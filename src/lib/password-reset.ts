import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email/mailer";
import { buildPasswordResetEmail } from "@/lib/email/password-reset-email";
import { hashToken } from "@/lib/email-verification";

const LIFETIME_MINUTES = 60;
const COOLDOWN_MS = 60 * 1000;
const MAX_PER_HOUR = 3;

// Emails a reset link if the address has an account. It says nothing either
// way, so the form can't be used to find out who is a customer.
export async function requestPasswordReset(
  email: string,
  siteUrl: string
): Promise<void> {
  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true, name: true, email: true },
  });
  if (!user) {
    return;
  }

  const now = Date.now();
  const recent = await prisma.passwordResetToken.findMany({
    where: { userId: user.id, createdAt: { gte: new Date(now - 60 * 60 * 1000) } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  if (
    recent.length >= MAX_PER_HOUR ||
    (recent[0] && now - recent[0].createdAt.getTime() < COOLDOWN_MS)
  ) {
    return;
  }

  const rawToken = randomBytes(32).toString("base64url");

  // Only the newest link works. Older rows are expired rather than deleted so
  // they still count towards the hourly limit.
  await prisma.passwordResetToken.updateMany({
    where: { userId: user.id },
    data: { expiresAt: new Date(now) },
  });
  const token = await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(now + LIFETIME_MINUTES * 60 * 1000),
    },
  });

  try {
    await sendEmail(
      buildPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl: `${siteUrl}/reset-password?token=${rawToken}`,
        validForMinutes: LIFETIME_MINUTES,
      })
    );
  } catch (error) {
    // Remove it so the person can try again straight away.
    await prisma.passwordResetToken.deleteMany({ where: { id: token.id } });
    console.error("Could not send password reset email:", error);
  }
}

async function findUsableToken(rawToken: string) {
  const token = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(rawToken) },
    include: { user: { select: { email: true } } },
  });
  return token && token.expiresAt.getTime() > Date.now() ? token : null;
}

export async function isResetTokenUsable(rawToken: string): Promise<boolean> {
  return (await findUsableToken(rawToken)) !== null;
}

// Sets the new password and burns the link. Returns false if the link is no
// longer usable.
export async function resetPassword(
  rawToken: string,
  password: string
): Promise<boolean> {
  const token = await findUsableToken(rawToken);
  if (!token) {
    return false;
  }

  const passwordHash = await bcrypt.hash(password, 10);

  return prisma.$transaction(async (tx) => {
    // Claim the link first, so two submissions can't both use it.
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: token.id, expiresAt: { gt: new Date() } },
      data: { expiresAt: new Date() },
    });
    if (claimed.count !== 1) {
      return false;
    }

    await tx.user.update({
      where: { id: token.userId },
      data: { passwordHash },
    });
    // Opening the emailed link also proves they own the address.
    await tx.user.updateMany({
      where: { id: token.userId, emailVerified: null },
      data: { emailVerified: new Date() },
    });
    await tx.emailVerificationToken.deleteMany({
      where: { userId: token.userId },
    });
    // Lift any lockout, so they can sign in with the new password.
    await tx.loginAttempt.deleteMany({
      where: { email: token.user.email.toLowerCase() },
    });

    return true;
  });
}
