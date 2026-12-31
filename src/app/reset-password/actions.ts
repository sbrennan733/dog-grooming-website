"use server";

import { redirect } from "next/navigation";
import { resetPassword } from "@/lib/password-reset";
import {
  newPasswordSchema,
  type ResetPasswordFormState,
} from "@/lib/validations/auth";

export async function setNewPassword(
  token: string,
  _prevState: ResetPasswordFormState,
  formData: FormData
): Promise<ResetPasswordFormState> {
  const parsed = newPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  if (!(await resetPassword(token, parsed.data.password))) {
    return {
      message: "This link has expired or has already been used. Please request a new one.",
    };
  }

  redirect("/login?reset=done");
}
