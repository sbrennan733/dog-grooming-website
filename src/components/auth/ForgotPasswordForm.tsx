"use client";

import { useActionState } from "react";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import { sendResetLink } from "@/app/forgot-password/actions";

export default function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(sendResetLink, undefined);

  if (state?.sent) {
    return (
      <p role="status" className="text-ink">
        If there&apos;s an account with that email address, we&apos;ve sent it a
        link to choose a new password. It can take a few minutes to arrive, and
        it&apos;s worth checking your junk folder.
      </p>
    );
  }

  return (
    <form action={formAction} className="space-y-5">
      <p className="text-muted">
        Enter the email address you signed up with and we&apos;ll send you a
        link to choose a new password.
      </p>

      <FormField
        label="Email"
        name="email"
        type="email"
        required
        autoComplete="email"
        errors={state?.error ? [state.error] : undefined}
      />

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Sending..." : "Send Reset Link"}
      </Button>
    </form>
  );
}
