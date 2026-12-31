"use client";

import { useState, FormEvent } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import { safeRedirectPath } from "@/lib/safe-redirect";

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [errorMessage, setErrorMessage] = useState<string>();
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setErrorMessage(undefined);

    const formData = new FormData(event.currentTarget);

    // Signing in via the client-side `signIn` (rather than a Server
    // Action) matters here: only this path updates the SessionProvider's
    // cached session immediately, so the Navbar reflects the logged-in
    // state without needing a manual page reload.
    const result = await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirect: false,
    });

    setPending(false);

    if (result?.error) {
      setErrorMessage(
        result.code === "too_many_attempts"
          ? "Too many attempts. Please wait 15 minutes and try again, or reset your password."
          : "Invalid email or password."
      );
      return;
    }

    router.push(
      safeRedirectPath(searchParams.get("callbackUrl"), window.location.origin)
    );
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {searchParams.get("reset") === "done" && (
        <p role="status" className="font-semibold text-ok-ink">
          Your password has been changed. Please log in.
        </p>
      )}

      <FormField
        label="Email"
        name="email"
        type="email"
        required
        autoComplete="email"
      />

      <FormField
        label="Password"
        name="password"
        type="password"
        required
        autoComplete="current-password"
      />

      <p className="text-sm">
        <Link
          href="/forgot-password"
          className="font-bold text-brand hover:underline"
        >
          Forgot your password?
        </Link>
      </p>

      {errorMessage && (
        <p role="alert" className="text-sm text-danger">
          {errorMessage}
        </p>
      )}

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Logging In..." : "Log In"}
      </Button>

      <p className="text-sm text-muted">
        Don&apos;t have an account?{" "}
        <Link
          href="/register"
          className="font-bold text-brand hover:underline"
        >
          Create one
        </Link>
      </p>
    </form>
  );
}
