"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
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

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("full_name, role, is_active")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profileError) {
        console.error("Profile lookup failed:", profileError);

        await supabase.auth.signOut();

        setError(
          "Your account could not be verified. Please contact the hall administrator.",
        );

        return;
      }

      if (!profile) {
        await supabase.auth.signOut();

        setError(
          "This account is not authorised to use the Asogli Hall system.",
        );

        return;
      }

      if (!profile.is_active) {
        await supabase.auth.signOut();

        setError(
          "Your account is currently inactive. Please contact the hall administrator.",
        );

        return;
      }

      /*
       * --------------------------------------------------------
       * STUDENT LOGIN
       * --------------------------------------------------------
       */

      if (profile.role === "student") {
        const { data: student, error: studentError } = await supabase
          .from("students")
          .select("student_id, student_name, is_active")
          .eq("user_id", data.user.id)
          .maybeSingle();

        if (studentError) {
          console.error(
            "Student profile lookup failed:",
            studentError,
          );

          await supabase.auth.signOut();

          setError(
            "Your account could not be verified. Please contact the hall administrator.",
          );

          return;
        }

        if (!student) {
          await supabase.auth.signOut();

          setError(
            "This account is not linked to an authorised student record.",
          );

          return;
        }

        if (!student.is_active) {
          await supabase.auth.signOut();

          setError(
            "Your student account is currently inactive. Please contact the hall administrator.",
          );

          return;
        }

        router.replace("/student");
        router.refresh();

        return;
      }

      /*
       * --------------------------------------------------------
       * ADMIN / SUPER ADMIN LOGIN
       * --------------------------------------------------------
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
       * --------------------------------------------------------
       * UNKNOWN ROLE
       * --------------------------------------------------------
       */

      await supabase.auth.signOut();

      setError(
        "This account does not have permission to access the system.",
      );
    } catch (loginError) {
      console.error("Unexpected login error:", loginError);

      setError(
        "Something went wrong while signing in. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#f7f8fc] text-slate-950">
      <div className="relative min-h-screen lg:grid lg:grid-cols-[1.2fr_0.8fr]">

        {/* =====================================================
            DECORATIVE BACKGROUND
        ====================================================== */}

        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-[#c8a951]/10 blur-3xl" />

          <div className="absolute right-0 top-1/3 h-[32rem] w-[32rem] rounded-full bg-[#173f35]/10 blur-3xl" />

          <svg
            className="absolute bottom-0 left-0 h-[65%] w-full opacity-[0.035]"
            viewBox="0 0 1000 600"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0 600V300L120 220V600M120 600V220L250 130V600M250 600V130L390 210V600M390 600V210L530 90V600M530 600V90L680 190V600M680 600V190L820 120V600M820 600V120L1000 250V600"
              stroke="#173f35"
              strokeWidth="3"
              fill="none"
            />
          </svg>
        </div>

        {/* =====================================================
            BRAND / HERO
        ====================================================== */}

        <section className="relative flex min-h-[560px] flex-col justify-between overflow-hidden bg-[#173f35] px-6 py-8 text-white sm:px-10 lg:min-h-screen lg:px-16 lg:py-12">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(200,169,81,0.18),transparent_30%),radial-gradient(circle_at_80%_80%,rgba(255,255,255,0.06),transparent_35%)]" />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-3">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white shadow-lg">
                <Building2 className="h-6 w-6 text-[#173f35]" />
              </div>

              <div>
                <p className="text-sm font-bold tracking-tight">
                  Asogli Hall
                </p>

                <p className="text-[10px] uppercase tracking-[0.22em] text-white/55">
                  Accommodation
                </p>
              </div>
            </div>
          </div>

          <div className="relative z-10 mx-auto w-full max-w-2xl py-16 lg:py-0">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/70 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5 text-[#c8a951]" />

              UHAS residential allocation
            </div>

            <h1 className="max-w-3xl text-5xl font-black tracking-[-0.04em] sm:text-6xl lg:text-7xl">
              Your place.
              <br />
              Your hall.
              <br />
              <span className="text-[#c8a951]">
                Your Asogli.
              </span>
            </h1>

            <p className="mt-7 max-w-xl text-base leading-7 text-white/65 sm:text-lg">
              A secure digital platform for student accommodation,
              room allocation and hall management at the University
              of Health and Allied Sciences.
            </p>

            {/* =================================================
                ARCHITECTURAL ILLUSTRATION
            ================================================== */}

            <div className="mt-12 hidden max-w-xl lg:block">
              <div className="relative h-44 overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.04] p-5 backdrop-blur-sm">
                <div className="absolute right-6 top-5 h-20 w-20 rounded-full border border-[#c8a951]/20" />

                <div className="absolute right-10 top-9 h-12 w-12 rounded-full bg-[#c8a951]/10" />

                <svg
                  viewBox="0 0 600 180"
                  className="absolute bottom-0 left-0 h-full w-full"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M40 160V80L110 35L180 80V160"
                    stroke="rgba(255,255,255,.28)"
                    strokeWidth="2"
                  />

                  <path
                    d="M180 160V60L270 10L360 60V160"
                    stroke="rgba(200,169,81,.7)"
                    strokeWidth="2"
                  />

                  <path
                    d="M360 160V80L440 35L520 80V160"
                    stroke="rgba(255,255,255,.28)"
                    strokeWidth="2"
                  />

                  {[
                    [65, 95],
                    [105, 95],
                    [205, 78],
                    [250, 78],
                    [295, 78],
                    [385, 95],
                    [430, 95],
                    [475, 95],
                  ].map(([x, y], index) => (
                    <rect
                      key={index}
                      x={x}
                      y={y}
                      width="20"
                      height="25"
                      rx="3"
                      fill={
                        index === 3
                          ? "rgba(200,169,81,.8)"
                          : "rgba(255,255,255,.12)"
                      }
                      stroke="rgba(255,255,255,.18)"
                    />
                  ))}

                  <path
                    d="M20 160H550"
                    stroke="rgba(255,255,255,.15)"
                    strokeWidth="2"
                  />
                </svg>

                <div className="absolute bottom-5 left-6 flex items-center gap-2 text-xs text-white/50">
                  <CheckCircle2 className="h-4 w-4 text-[#c8a951]" />

                  Secure allocation platform
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 flex flex-wrap gap-x-8 gap-y-3 text-xs text-white/45">
            <span>640 beds</span>
            <span>160 rooms</span>
            <span>4 blocks</span>
            <span>Authorised users only</span>
          </div>
        </section>

        {/* =====================================================
            LOGIN
        ====================================================== */}

        <section className="relative flex items-center justify-center px-6 py-12 sm:px-10 lg:px-12">
          <div className="w-full max-w-md">

            {/* Header */}

            <div className="mb-8">
              <div className="mb-6 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#173f35] text-white shadow-lg shadow-[#173f35]/10">
                <LockKeyhole className="h-5 w-5" />
              </div>

              <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#173f35]">
                Secure access
              </p>

              <h2 className="text-3xl font-black tracking-[-0.03em] sm:text-4xl">
                Welcome back.
              </h2>

              <p className="mt-3 text-sm leading-6 text-slate-500">
                Sign in to manage your accommodation or access
                your student allocation.
              </p>
            </div>

            {/* Error */}

            {error && (
              <div
                role="alert"
                className="mb-6 flex gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm leading-5 text-red-700"
              >
                <div className="mt-0.5 shrink-0">
                  <span className="block h-2 w-2 rounded-full bg-red-500" />
                </div>

                <p>{error}</p>
              </div>
            )}

            {/* Login Form */}

            <form
              onSubmit={handleSubmit}
              className="space-y-5"
            >
              {/* Login ID */}

              <div>
                <label
                  htmlFor="loginId"
                  className="mb-2 block text-sm font-semibold text-slate-800"
                >
                  Student number or admin email
                </label>

                <input
                  id="loginId"
                  type="text"
                  value={loginId}
                  onChange={(event) =>
                    setLoginId(event.target.value)
                  }
                  placeholder="e.g. UHAS202400001"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  disabled={loading}
                  className="h-14 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm shadow-sm outline-none transition placeholder:text-slate-400 focus:border-[#173f35] focus:ring-4 focus:ring-[#173f35]/10 disabled:cursor-not-allowed disabled:opacity-60"
                />
              </div>

              {/* Password */}

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label
                    htmlFor="password"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Password
                  </label>
                </div>

                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(event) =>
                    setPassword(event.target.value)
                  }
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                  disabled={loading}
                  className="h-14 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm shadow-sm outline-none transition placeholder:text-slate-400 focus:border-[#173f35] focus:ring-4 focus:ring-[#173f35]/10 disabled:cursor-not-allowed disabled:opacity-60"
                />

                {/* Forgot Password */}

                <div className="mt-2 flex justify-end">
                  <Link
                    href="/forgot-password"
                    className="text-xs font-semibold text-[#173f35] transition hover:text-[#c8a951]"
                  >
                    Forgot password?
                  </Link>
                </div>
              </div>

              {/* Submit */}

              <button
                type="submit"
                disabled={loading}
                className="group flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#173f35] px-5 text-sm font-bold text-white shadow-lg shadow-[#173f35]/15 transition hover:-translate-y-0.5 hover:bg-[#12352d] hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
              >
                {loading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />

                    Signing in...
                  </>
                ) : (
                  <>
                    Sign in

                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </button>
            </form>

            {/* New Student */}

            <div className="my-8 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />

              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                New student
              </span>

              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <Link
              href="/activate"
              className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-[#173f35]/30 hover:shadow-md"
            >
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Activate your account
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  First time accessing Asogli Hall?
                </p>
              </div>

              <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#f8f2df] text-[#173f35] transition group-hover:bg-[#173f35] group-hover:text-white">
                <ArrowRight className="h-4 w-4" />
              </div>
            </Link>

            {/* Security Notice */}

            <div className="mt-8 flex items-start gap-3 rounded-2xl bg-slate-100/80 p-4">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#173f35]" />

              <p className="text-xs leading-5 text-slate-500">
                Access is restricted to authorised Asogli Hall
                users. Your account credentials are securely
                authenticated before access is granted.
              </p>
            </div>

            {/* Home */}

            <div className="mt-8 text-center">
              <Link
                href="/"
                className="text-xs font-semibold text-slate-400 transition hover:text-[#173f35]"
              >
                Back to home
              </Link>
            </div>

            <p className="mt-6 text-center text-[10px] uppercase tracking-[0.16em] text-slate-300">
              University of Health and Allied Sciences
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}