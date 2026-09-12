"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ActivatePage() {
  const router = useRouter();
  const supabase = createClient();

  const [studentId, setStudentId] = useState("");
  const [accessCode, setAccessCode] = useState("");
const [phone, setPhone] = useState("");
const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");

    const normalizedStudentId = studentId.trim().toUpperCase();
    const normalizedAccessCode = accessCode.trim().toUpperCase();

    if (!normalizedStudentId) {
      setError("Enter your Student ID.");
      return;
    }

    if (!normalizedAccessCode) {
      setError("Enter your access code.");
      return;
    }
if (!phone.trim()) {
  setError("Enter your phone number.");
  return;
}

if (!/^\+?[0-9]{10,15}$/.test(phone.trim())) {
  setError("Enter a valid phone number.");
  return;
}


    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/auth/activate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
  studentId: normalizedStudentId,
  accessCode: normalizedAccessCode,
  phone: phone.trim(),
  password,
}),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error || "Account activation failed.");
        return;
      }

      if (!result.session?.access_token || !result.session?.refresh_token) {
        setError("Account was created, but the session could not be established.");
        return;
      }

      /*
       * Install the authenticated session in the browser.
       */
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: result.session.access_token,
        refresh_token: result.session.refresh_token,
      });

      if (sessionError) {
        console.error("Session setup failed:", sessionError);

        setError(
          "Your account was activated, but we could not sign you in automatically."
        );

        return;
      }

      setSuccess(
        `Account activated successfully. Welcome, ${result.student.studentName}.`
      );

      /*
       * Give Supabase a moment to persist the session before
       * moving to the dashboard.
       */
      setTimeout(() => {
        router.push("/student");
        router.refresh();
      }, 500);
    } catch (activationError) {
      console.error("Activation request failed:", activationError);

      setError(
        "Unable to connect to the activation service. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-md items-center">
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-8">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">
              Asogli Hall
            </p>

            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
              Activate your account
            </h1>

            <p className="mt-3 text-sm leading-6 text-slate-600">
              First-time students should use the Student ID and one-time
              access code issued for room allocation.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
            >
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="studentId"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Student ID
              </label>

              <input
                id="studentId"
                name="studentId"
                type="text"
                autoComplete="username"
                value={studentId}
                onChange={(event) =>
                  setStudentId(event.target.value.toUpperCase())
                }
                placeholder="e.g. UHAS202500077"
                disabled={loading}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm uppercase outline-none transition focus:border-slate-950 focus:ring-2 focus:ring-slate-200 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="accessCode"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Access Code
              </label>

              <input
                id="accessCode"
                name="accessCode"
                type="text"
                autoComplete="one-time-code"
                value={accessCode}
                onChange={(event) =>
                  setAccessCode(event.target.value.toUpperCase())
                }
                placeholder="Enter your one-time code"
                disabled={loading}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm uppercase tracking-wider outline-none transition focus:border-slate-950 focus:ring-2 focus:ring-slate-200 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
<div>
  <label
    htmlFor="phone"
    className="mb-2 block text-sm font-medium text-slate-700"
  >
    Phone Number
  </label>

  <input
    id="phone"
    name="phone"
    type="tel"
    autoComplete="tel"
    value={phone}
    onChange={(event) => setPhone(event.target.value)}
    placeholder="e.g. 0241234567"
    disabled={loading}
    className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-slate-950 focus:ring-2 focus:ring-slate-200 disabled:bg-slate-100"
  />

  <p className="mt-2 text-xs text-slate-500">
    This number will be associated with your Asogli Hall account.
  </p>
</div>
                Create Password
              </label>

              <input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 8 characters"
                disabled={loading}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-slate-950 focus:ring-2 focus:ring-slate-200 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="confirmPassword"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Confirm Password
              </label>

              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) =>
                  setConfirmPassword(event.target.value)
                }
                placeholder="Re-enter your password"
                disabled={loading}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-slate-950 focus:ring-2 focus:ring-slate-200 disabled:bg-slate-100"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-slate-950 px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Activating account..." : "Activate Account"}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-200 pt-6 text-center">
            <p className="text-sm text-slate-600">
              Already activated your account?
            </p>

            <button
              type="button"
              onClick={() => router.push("/login")}
              className="mt-2 text-sm font-semibold text-slate-950 underline underline-offset-4"
            >
              Sign in
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}