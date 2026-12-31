import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { authConfig } from "./auth.config";
import { prisma } from "@/lib/prisma";
import {
  clearLoginAttempts,
  hashNetworkAddress,
  takeLoginAttempt,
} from "@/lib/login-limit";

// The login form reads this code to explain why sign-in was refused.
class TooManyAttempts extends CredentialsSignin {
  code = "too_many_attempts";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: {},
        password: {},
      },
      async authorize(credentials, request) {
        const { email, password } = credentials;

        if (typeof email !== "string" || typeof password !== "string") {
          return null;
        }

        // Vercel sets this header itself, so a visitor can't fake it there.
        const address =
          request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
          "unknown";
        const attemptEmail = email.trim().toLowerCase();
        const attemptNetwork = hashNetworkAddress(address);

        if (!(await takeLoginAttempt(attemptEmail, attemptNetwork))) {
          throw new TooManyAttempts();
        }

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
          return null;
        }

        const passwordsMatch = await bcrypt.compare(
          password,
          user.passwordHash
        );
        if (!passwordsMatch) {
          return null;
        }

        await clearLoginAttempts(attemptEmail, attemptNetwork);

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        };
      },
    }),
  ],
});
