// Stops password guessing. Attempts are kept in the database because the site
// runs as many short-lived servers, so a count held in memory would be lost.
import { createHmac } from "node:crypto";
import { prisma } from "@/lib/prisma";

export const MAX_ATTEMPTS = 5;
// A higher ceiling across all networks. Without the split, anyone who knew the
// business's public email address could lock the owner out with five guesses.
const MAX_ATTEMPTS_ANY_NETWORK = 20;
export const LOCKOUT_MINUTES = 15;

const WINDOW_MS = LOCKOUT_MINUTES * 60 * 1000;
const KEEP_MS = 24 * 60 * 60 * 1000;

export function hashNetworkAddress(address: string): string {
  return createHmac("sha256", process.env.AUTH_SECRET ?? "")
    .update(address)
    .digest("hex");
}

// Records an attempt and says whether it may go ahead. It is recorded before
// the password is checked, so firing many guesses at once doesn't get past the
// limit. A refused attempt is removed again, so it doesn't extend the lockout.
export async function takeLoginAttempt(
  email: string,
  ipHash: string
): Promise<boolean> {
  await prisma.loginAttempt.deleteMany({
    where: { createdAt: { lt: new Date(Date.now() - KEEP_MS) } },
  });

  const attempt = await prisma.loginAttempt.create({
    data: { email, ipHash },
  });

  const since = new Date(Date.now() - WINDOW_MS);
  const fromThisNetwork = await prisma.loginAttempt.count({
    where: { email, ipHash, createdAt: { gte: since } },
  });
  const fromAnywhere = await prisma.loginAttempt.count({
    where: { email, createdAt: { gte: since } },
  });

  if (
    fromThisNetwork > MAX_ATTEMPTS ||
    fromAnywhere > MAX_ATTEMPTS_ANY_NETWORK
  ) {
    await prisma.loginAttempt.deleteMany({ where: { id: attempt.id } });
    return false;
  }

  return true;
}

// After a successful sign-in the count starts again.
export async function clearLoginAttempts(
  email: string,
  ipHash: string
): Promise<void> {
  await prisma.loginAttempt.deleteMany({ where: { email, ipHash } });
}
