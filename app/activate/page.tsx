"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  LockKeyhole,
  Phone,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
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
    const normalizedPhone = phone.trim();

    if (!normalizedStudentId) {
      setError("Enter your Student ID.");
      return;
    }

    if (!normalizedAccessCode) {
      setError("Enter your access code.");
      return;
    }

    if (!normalizedPhone) {
      setError("Enter your phone number.");
      return;
    }

    if (!/^\+?[0-9]{10,15}$/.test(normalizedPhone)) {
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
          phone: normalizedPhone,
          password,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error || "Account activation failed.");
        return;
      }

      if (
        !result.session?.access_token ||
        !result.session?.refresh_token
      ) {
        setError(
          "Account was created, but the session could not be established.",
        );
        return;
      }

      const { error: sessionError } =
        await supabase.auth.setSession({
          access_token: result.session.access_token,
          refresh_token: result.session.refresh_token,
        });

      if (sessionError) {
        console.error("Session setup failed:", sessionError);

        setError(
          "Your account was activated, but we could not sign you in automatically.",
        );

        return;
      }

      setSuccess(
        `Account activated successfully. Welcome, ${result.student.studentName}.`,
      );

      setTimeout(() => {
        router.push("/student");
        router.refresh();
      }, 500);
    } catch (activationError) {
      console.error(
        "Activation request failed:",
        activationError,
      );

      setError(
        "Unable to connect to the activation service. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#f7f8fc]">
      <div className="grid min-h-screen lg:grid-cols-[0.92fr_1.08fr]">
        {/* LEFT PANEL */}
        <section className="relative hidden overflow-hidden bg-[#173f35] lg:flex">
          <div className="absolute inset-0">
            <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-[#c8a951]/10 blur-3xl" />
            <div className="absolute -bottom-40 -right-20 h-[32rem] w-[32rem] rounded-full bg-white/5 blur-3xl" />

            <svg
              className="absolute inset-0 h-full w-full opacity-[0.07]"
              viewBox="0 0 800 900"
              fill="none"
              aria-hidden="true"
            >
              <defs>
                <pattern
                  id="grid"
                  width="48"
                  height="48"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M48 0H0V48"
                    stroke="white"
                    strokeWidth="1"
                  />
                </pattern>
              </defs>

              <rect width="800" height="900" fill="url(#grid)" />
            </svg>
          </div>

          <div className="relative z-10 flex w-full flex-col justify-between p-10 xl:p-14">
            <Link
              href="/"
              className="inline-flex w-fit items-center gap-3"
            >
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white shadow-lg">
                <svg
                  viewBox="0 0 48 48"
                  className="h-7 w-7"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M8 21.5 24 9l16 12.5v16a2.5 2.5 0 0 1-2.5 2.5h-27A2.5 2.5 0 0 1 8 37.5v-16Z"
                    stroke="#173f35"
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M15 39V24h18v15"
                    stroke="#173f35"
                    strokeWidth="2.4"
                  />
                  <path
                    d="M20 39V29h8v10"
                    stroke="#c8a951"
                    strokeWidth="2.4"
                  />
                  <path
                    d="M5 22.5 24 7l19 15.5"
                    stroke="#c8a951"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <div>
                <div className="text-base font-bold text-white">
                  Asogli Hall
                </div>
                <div className="mt-1 text-[10px] font-medium uppercase tracking-[0.2em] text-white/55">
                  Accommodation
                </div>
              </div>
            </Link>

            <div className="mx-auto w-full max-w-xl">
              <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-2 text-xs font-medium text-white/80 backdrop-blur">
                <Sparkles className="h-3.5 w-3.5 text-[#c8a951]" />
                Secure student onboarding
              </div>

              <h1 className="max-w-lg text-5xl font-semibold leading-[1.05] tracking-[-0.04em] text-white xl:text-6xl">
                Your room.
                <br />
                Your space.
                <br />
                <span className="text-[#c8a951]">
                  Your Asogli.
                </span>
              </h1>

              <p className="mt-7 max-w-md text-base leading-7 text-white/65">
                Activate your student account once, then use
                your secure account to manage your accommodation
                journey.
              </p>

              <div className="mt-10 space-y-4">
                {[
                  {
                    icon: KeyRound,
                    title: "Use your issued access code",
                    text: "Your one-time code verifies your student record.",
                  },
                  {
                    icon: ShieldCheck,
                    title: "Secure account creation",
                    text: "Your credentials are handled through the authenticated system.",
                  },
                  {
                    icon: CheckCircle2,
                    title: "Continue to your dashboard",
                    text: "Once activated, you can proceed directly to your student portal.",
                  },
                ].map((item) => {
                  const Icon = item.icon;

                  return (
                    <div
                      key={item.title}
                      className="flex items-start gap-4"
                    >
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 text-[#c8a951]">
                        <Icon className="h-5 w-5" />
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-white">
                          {item.title}
                        </p>
                        <p className="mt-1 text-xs leading-5 text-white/50">
                          {item.text}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <p className="text-xs text-white/35">
              Asogli Hall Student Accommodation System
            </p>
          </div>
        </section>

        {/* RIGHT PANEL */}
        <section className="relative flex min-h-screen items-center justify-center px-5 py-8 sm:px-8 lg:px-12">
          <div className="pointer-events-none absolute right-0 top-0 h-72 w-72 rounded-full bg-[#c8a951]/10 blur-3xl" />
          <div className="pointer-events-none absolute bottom-0 left-0 h-72 w-72 rounded-full bg-[#173f35]/5 blur-3xl" />

          <div className="relative z-10 w-full max-w-xl">
            {/* MOBILE BRAND */}
            <div className="mb-8 lg:hidden">
              <Link
                href="/"
                className="inline-flex items-center gap-3"
              >
                <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#173f35] shadow-sm">
                  <svg
                    viewBox="0 0 48 48"
                    className="h-7 w-7"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M8 21.5 24 9l16 12.5v16a2.5 2.5 0 0 1-2.5 2.5h-27A2.5 2.5 0 0 1 8 37.5v-16Z"
                      stroke="white"
                      strokeWidth="2.4"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M15 39V24h18v15"
                      stroke="white"
                      strokeWidth="2.4"
                    />
                    <path
                      d="M20 39V29h8v10"
                      stroke="#c8a951"
                      strokeWidth="2.4"
                    />
                    <path
                      d="M5 22.5 24 7l19 15.5"
                      stroke="#c8a951"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                <div>
                  <div className="text-[15px] font-bold text-[#173f35]">
                    Asogli Hall
                  </div>
                  <div className="mt-1 text-[10px] font-medium uppercase tracking-[0.18em] text-slate-400">
                    Accommodation
                  </div>
                </div>
              </Link>
            </div>

            <div className="rounded-[2rem] border border-slate-200/80 bg-white/85 p-6 shadow-[0_24px_80px_rgba(16,24,40,0.08)] backdrop-blur-xl sm:p-9">
              {/* HEADER */}
              <div className="mb-8">
                <div className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f8f2df] text-[#173f35]">
                  <UserRound className="h-5 w-5" />
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#c8a951]">
                      First-time access
                    </p>

                    <h2 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-slate-950">
                      Activate account
                    </h2>
                  </div>

                  <div className="hidden rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-500 sm:block">
                    Step 1 of 1
                  </div>
                </div>

                <p className="mt-3 max-w-lg text-sm leading-6 text-slate-500">
                  Enter the details issued to you by the hall
                  administration to create your secure student
                  account.
                </p>
              </div>

              {/* ALERTS */}
              {error && (
                <div
                  role="alert"
                  className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-700"
                >
                  <div className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-red-500" />
                  <span>{error}</span>
                </div>
              )}

              {success && (
                <div
                  role="status"
                  className="mb-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-700"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{success}</span>
                </div>
              )}

              <form
                onSubmit={handleSubmit}
                className="space-y-5"
              >
                {/* STUDENT ID + ACCESS CODE */}
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="studentId"
                      className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                    >
                      Student ID
                    </label>

                    <div className="relative">
                      <UserRound className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                      <input
                        id="studentId"
                        name="studentId"
                        type="text"
                        autoComplete="username"
                        value={studentId}
                        onChange={(event) =>
                          setStudentId(
                            event.target.value.toUpperCase(),
                          )
                        }
                        placeholder="UHAS202500077"
                        disabled={loading}
                        className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-11 pr-4 text-sm font-medium uppercase tracking-wide text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#173f35] focus:bg-white focus:ring-4 focus:ring-[#173f35]/5 disabled:cursor-not-allowed disabled:opacity-60"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="accessCode"
                      className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                    >
                      Access Code
                    </label>

                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                      <input
                        id="accessCode"
                        name="accessCode"
                        type="text"
                        autoComplete="one-time-code"
                        value={accessCode}
                        onChange={(event) =>
                          setAccessCode(
                            event.target.value.toUpperCase(),
                          )
                        }
                        placeholder="ONE-TIME CODE"
                        disabled={loading}
                        className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-11 pr-4 text-sm font-semibold uppercase tracking-wider text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#173f35] focus:bg-white focus:ring-4 focus:ring-[#173f35]/5 disabled:cursor-not-allowed disabled:opacity-60"
                      />
                    </div>
                  </div>
                </div>

                {/* PHONE */}
                <div>
                  <label
                    htmlFor="phone"
                    className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Phone Number
                  </label>

                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                    <input
                      id="phone"
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(event) =>
                        setPhone(event.target.value)
                      }
                      placeholder="0241234567"
                      disabled={loading}
                      className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#173f35] focus:bg-white focus:ring-4 focus:ring-[#173f35]/5 disabled:cursor-not-allowed disabled:opacity-60"
                    />
                  </div>

                  <p className="mt-2 text-xs text-slate-400">
                    This number will be associated with your
                    Asogli Hall account.
                  </p>
                </div>

                {/* PASSWORDS */}
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="password"
                      className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                    >
                      Create Password
                    </label>

                    <div className="relative">
                      <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                      <input
                        id="password"
                        name="password"
                        type="password"
                        autoComplete="new-password"
                        value={password}
                        onChange={(event) =>
                          setPassword(event.target.value)
                        }
                        placeholder="At least 8 characters"
                        disabled={loading}
                        className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#173f35] focus:bg-white focus:ring-4 focus:ring-[#173f35]/5 disabled:cursor-not-allowed disabled:opacity-60"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="confirmPassword"
                      className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                    >
                      Confirm Password
                    </label>

                    <div className="relative">
                      <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                      <input
                        id="confirmPassword"
                        name="confirmPassword"
                        type="password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(event) =>
                          setConfirmPassword(
                            event.target.value,
                          )
                        }
                        placeholder="Re-enter password"
                        disabled={loading}
                        className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#173f35] focus:bg-white focus:ring-4 focus:ring-[#173f35]/5 disabled:cursor-not-allowed disabled:opacity-60"
                      />
                    </div>
                  </div>
                </div>

                {/* SECURITY NOTE */}
                <div className="flex items-start gap-3 rounded-xl bg-slate-50 px-4 py-3.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#173f35]" />

                  <p className="text-xs leading-5 text-slate-500">
                    Your password is used to secure your student
                    account. Never share it or your access code with
                    another person.
                  </p>
                </div>

                {/* SUBMIT */}
                <button
                  type="submit"
                  disabled={loading}
                  className="group flex h-13 w-full items-center justify-center gap-2 rounded-xl bg-[#173f35] px-5 text-sm font-semibold text-white shadow-[0_10px_25px_rgba(23,63,53,0.18)] transition hover:-translate-y-0.5 hover:bg-[#12352d] hover:shadow-[0_14px_30px_rgba(23,63,53,0.24)] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
                >
                  {loading ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                      Activating account...
                    </>
                  ) : (
                    <>
                      Activate Account
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </>
                  )}
                </button>
              </form>

              {/* FOOTER */}
              <div className="mt-7 border-t border-slate-100 pt-6 text-center">
                <p className="text-sm text-slate-500">
                  Already activated your account?
                </p>

                <Link
                  href="/login"
                  className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[#173f35] transition hover:text-[#c8a951]"
                >
                  Sign in
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            <p className="mt-5 text-center text-[11px] text-slate-400">
              Secure access • Student accommodation • Asogli Hall
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}