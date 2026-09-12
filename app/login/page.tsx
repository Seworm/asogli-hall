"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getStudentAuthEmail } from "@/lib/auth/student-email";

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();

  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setLoading(true);

    const identifier = loginId.trim();

    if (!identifier) {
      setError("Enter your student number or admin email.");
      setLoading(false);
      return;
    }

    if (!password) {
      setError("Enter your password.");
      setLoading(false);
      return;
    }

    try {
      /*
       * Students use their Student ID.
       * Administrators use their Supabase Auth email.
       *
       * Student IDs are converted to the internal synthetic
       * email address. Admin emails are used directly.
       */
      const looksLikeEmail = identifier.includes("@");

      const authEmail = looksLikeEmail
        ? identifier.toLowerCase()
        : getStudentAuthEmail(identifier.toUpperCase());

      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: authEmail,
          password,
        });

      if (signInError || !data.user) {
        console.error("Sign-in failed:", signInError);
        setError("Invalid student number/email or password.");
        return;
      }

      /*
       * Determine the account type from the protected profile.
       */
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("full_name, role, is_active")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profileError) {
        console.error("Profile lookup failed:", profileError);

        await supabase.auth.signOut();

        setError(
          "Your account could not be verified. Please contact the hall administrator."
        );

        return;
      }

      if (!profile) {
        await supabase.auth.signOut();

        setError(
          "This account is not authorised to use the Asogli Hall system."
        );

        return;
      }

      if (!profile.is_active) {
        await supabase.auth.signOut();

        setError(
          "Your account is currently inactive. Please contact the hall administrator."
        );

        return;
      }

      /*
       * Student account.
       *
       * Confirm that the Auth user is actually linked
       * to an authorised student record.
       */
      if (profile.role === "student") {
        const { data: student, error: studentError } =
          await supabase
            .from("students")
            .select("student_id, student_name, is_active")
            .eq("user_id", data.user.id)
            .maybeSingle();

        if (studentError) {
          console.error(
            "Student profile lookup failed:",
            studentError
          );

          await supabase.auth.signOut();

          setError(
            "Your account could not be verified. Please contact the hall administrator."
          );

          return;
        }

        if (!student) {
          await supabase.auth.signOut();

          setError(
            "This account is not linked to an authorised student record."
          );

          return;
        }

        if (!student.is_active) {
          await supabase.auth.signOut();

          setError(
            "Your student account is currently inactive. Please contact the hall administrator."
          );

          return;
        }

        router.replace("/student");
        router.refresh();
        return;
      }

      /*
       * Administrator accounts.
       */
      if (
        profile.role === "admin" ||
        profile.role === "super_admin"
      ) {
        router.replace("/admin/dashboard");
        router.refresh();
        return;
      }

      /*
       * Unknown role.
       */
      await supabase.auth.signOut();

      setError(
        "This account does not have permission to access the system."
      );
    } catch (loginError) {
      console.error("Unexpected login error:", loginError);

      setError(
        "Something went wrong while signing in. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <div className="flex min-h-screen flex-col lg:flex-row">
        <section className="flex flex-1 items-center justify-center px-6 py-16 lg:px-16">
          <div className="w-full max-w-xl">
            <div className="mb-10">
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-2xl font-black text-slate-950">
                A
              </div>

              <p className="mb-3 text-sm font-semibold uppercase tracking-[0.25em] text-slate-400">
                University of Health and Allied Sciences
              </p>

              <h1 className="text-5xl font-black tracking-tight sm:text-6xl">
                Asogli Hall
              </h1>

              <p className="mt-5 max-w-lg text-lg leading-8 text-slate-400">
                Residential bed allocation and hall management system.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                <p className="text-3xl font-bold">640</p>
                <p className="mt-1 text-sm text-slate-400">
                  Total beds
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                <p className="text-3xl font-bold">160</p>
                <p className="mt-1 text-sm text-slate-400">
                  Rooms
                </p>
              </div>

              <div className="col-span-2 rounded-2xl border border-white/10 bg-white/5 p-5 sm:col-span-1">
                <p className="text-3xl font-bold">4</p>
                <p className="mt-1 text-sm text-slate-400">
                  Blocks
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="flex w-full items-center justify-center bg-white px-6 py-16 text-slate-950 lg:w-[480px] lg:px-12">
          <div className="w-full max-w-sm">
            <div className="mb-8">
              <h2 className="text-3xl font-bold tracking-tight">
                Sign in
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                Access the Asogli Hall allocation system.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-5 text-red-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="loginId"
                  className="mb-2 block text-sm font-semibold"
                >
                  Student number or admin email
                </label>

                <input
                  id="loginId"
                  type="text"
                  value={loginId}
                  onChange={(event) => setLoginId(event.target.value)}
                  placeholder="Student number or admin email"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  disabled={loading}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 disabled:cursor-not-allowed disabled:opacity-60"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-sm font-semibold"
                >
                  Password
                </label>

                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(event) =>
                    setPassword(event.target.value)
                  }
                  placeholder="Enter password"
                  autoComplete="current-password"
                  required
                  disabled={loading}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 disabled:cursor-not-allowed disabled:opacity-60"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-slate-950 px-4 py-3.5 font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Signing in..." : "Sign in"}
              </button>
            </form>

            <div className="mt-6 text-center">
              <p className="text-sm text-slate-500">
                First time using Asogli Hall?
              </p>

              <Link
                href="/activate"
                className="mt-2 inline-block text-sm font-semibold text-slate-950 underline underline-offset-4 hover:text-slate-700"
              >
                Activate your account
              </Link>
            </div>

            <div className="mt-8 border-t border-slate-200 pt-6">
              <p className="text-center text-xs leading-5 text-slate-400">
                Access is restricted to authorised Asogli Hall users.
              </p>
            </div>

            <div className="mt-6 text-center">
              <Link
                href="/"
                className="text-sm font-medium text-slate-500 hover:text-slate-950"
              >
                Back to home
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}