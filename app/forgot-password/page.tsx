"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const supabase = createClient();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSent(false);
    setLoading(true);

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      setError("Enter your email address.");
      setLoading(false);
      return;
    }

    try {
      const redirectTo = `${window.location.origin}/reset-password`;

      const { error: resetError } =
        await supabase.auth.resetPasswordForEmail(normalizedEmail, {
          redirectTo,
        });

      if (resetError) {
        console.error("Password reset request failed:", resetError);

        setError(
          "We could not send the password reset email. Please check the email address and try again.",
        );
        return;
      }

      setSent(true);
    } catch (resetError) {
      console.error("Unexpected password reset error:", resetError);

      setError(
        "Something went wrong. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f8fc] text-slate-950">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <Link
            href="/login"
            className="mb-8 inline-flex items-center gap-2 text-xs font-semibold text-slate-400 transition hover:text-[#173f35]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to sign in
          </Link>

          <div className="rounded-[2rem] border border-slate-200 bg-white p-7 shadow-xl shadow-slate-200/40 sm:p-9">
            <div className="mb-7">
              <div className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-[#173f35] text-white shadow-lg">
                <Mail className="h-5 w-5" />
              </div>

              <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#173f35]">
                Account recovery
              </p>

              <h1 className="text-3xl font-black tracking-[-0.03em]">
                Reset your password.
              </h1>

              <p className="mt-3 text-sm leading-6 text-slate-500">
                Enter the email address associated with your Asogli Hall
                account and we will send you a secure password reset link.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm leading-5 text-red-700"
              >
                {error}
              </div>
            )}

            {sent ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                <div className="flex gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />

                  <div>
                    <p className="text-sm font-bold text-emerald-900">
                      Check your email
                    </p>

                    <p className="mt-1 text-sm leading-6 text-emerald-700">
                      If an account exists for that email address, a password
                      reset link has been sent. Check your inbox and spam
                      folder.
                    </p>
                  </div>
                </div>

                <Link
                  href="/login"
                  className="mt-5 flex h-12 items-center justify-center gap-2 rounded-xl bg-[#173f35] text-sm font-bold text-white transition hover:bg-[#12352d]"
                >
                  Return to sign in
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label
                    htmlFor="email"
                    className="mb-2 block text-sm font-semibold text-slate-800"
                  >
                    Account email
                  </label>

                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="admin@example.com"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    disabled={loading}
                    className="h-14 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm shadow-sm outline-none transition placeholder:text-slate-400 focus:border-[#173f35] focus:ring-4 focus:ring-[#173f35]/10 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="group flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#173f35] px-5 text-sm font-bold text-white shadow-lg shadow-[#173f35]/15 transition hover:-translate-y-0.5 hover:bg-[#12352d] hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
                >
                  {loading ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                      Sending link...
                    </>
                  ) : (
                    <>
                      Send reset link
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </>
                  )}
                </button>
              </form>
            )}

            <div className="mt-7 border-t border-slate-100 pt-6 text-center">
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate-300">
                University of Health and Allied Sciences
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}