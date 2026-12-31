"use server";

import { after } from "next/server";
import { z } from "zod";
import { requestPasswordReset } from "@/lib/password-reset";
import { getSiteUrl } from "@/lib/site-url";

export type ForgotPasswordState =
  | { error?: string; sent?: boolean }
  | undefined;

export async function sendResetLink(
  _prevState: ForgotPasswordState,
  formData: FormData
): Promise<ForgotPasswordState> {
  const email = z.email().safeParse(String(formData.get("email") ?? "").trim());
  if (!email.success) {
    return { error: "Please enter a valid email address." };
  }

  const siteUrl = await getSiteUrl();

  // Done after the reply is sent, so the form answers equally quickly whether
  // or not the address has an account.
  after(() => requestPasswordReset(email.data, siteUrl));

  return { sent: true };
}
