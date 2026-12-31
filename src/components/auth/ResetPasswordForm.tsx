"use client";

import { useActionState } from "react";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import { setNewPassword } from "@/app/reset-password/actions";

export default function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(
    setNewPassword.bind(null, token),
    undefined
  );

  return (
    <form action={formAction} className="space-y-5">
      <FormField
        label="New password"
        name="password"
        type="password"
        required
        autoComplete="new-password"
        errors={state?.errors?.password}
      />

      <p className="text-sm text-muted">
        At least 8 characters, with a letter and a number.
      </p>

      <FormField
        label="Confirm new password"
        name="confirmPassword"
        type="password"
        required
        autoComplete="new-password"
        errors={state?.errors?.confirmPassword}
      />

      {state?.message && (
        <p role="alert" className="text-sm text-danger">
          {state.message}
        </p>
      )}

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Saving..." : "Save New Password"}
      </Button>
    </form>
  );
}
