import type { Metadata } from "next";
import Link from "next/link";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";
import { isResetTokenUsable } from "@/lib/password-reset";

export const metadata: Metadata = {
  title: "Choose a New Password",
  robots: { index: false, follow: false },
  // The address holds the reset token, so never pass it on to another site.
  referrer: "no-referrer",
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  // Only looks: the link is used up when the form is submitted, so email
  // scanners that open links don't spend it.
  const usable = typeof token === "string" && (await isResetTokenUsable(token));

  return (
    <div className="bg-background px-6 py-20">
      <div className="mx-auto max-w-md">
        <h1 className="mb-8 text-center text-4xl text-ink">
          Choose a New Password
        </h1>

        <div className="rounded-3xl bg-surface p-8 shadow-soft">
          {usable ? (
            <ResetPasswordForm token={token} />
          ) : (
            <p className="text-ink">
              This link has expired or has already been used.{" "}
              <Link
                href="/forgot-password"
                className="font-bold text-brand hover:underline"
              >
                Request a new one
              </Link>
              .
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
