import type { Metadata } from "next";
import Link from "next/link";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Forgot Password",
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return (
    <div className="bg-background px-6 py-20">
      <div className="mx-auto max-w-md">
        <h1 className="mb-8 text-center text-4xl text-ink">Forgot Password</h1>

        <div className="rounded-3xl bg-surface p-8 shadow-soft">
          <ForgotPasswordForm />

          <p className="mt-5 text-sm text-muted">
            <Link href="/login" className="font-bold text-brand hover:underline">
              Back to log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
