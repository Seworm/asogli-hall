import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  BedDouble,
  Building2,
  CheckCircle2,
  ChevronRight,
  GraduationCap,
  House,
  LogOut,
  MapPin,
  MessageSquareText,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import CancelAllocationButton from "./allocation/CancelAllocationButton/CancelAllocationButton";


type ProblemReport = {
  id: string;
  report_number?: string | null;
  category?: string | null;
  priority?: string | null;
  subject?: string | null;
  description?: string | null;
  status?: string | null;
  resolution?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  resolved_at?: string | null;
  closed_at?: string | null;
};

export default async function StudentPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: student, error } = await supabase
    .from("students")
    .select(
      "id, student_id, student_name, level, programme, gender, is_active"
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !student || !student.is_active) {
    redirect("/login");
  }

  const { data: allocation } = await supabase.rpc("my_allocation");

  const currentAllocation = allocation?.[0] ?? null;

  return (
    <main className="min-h-screen bg-[#f7f8fc] text-slate-950">
      {/* Background decoration */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -right-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-[#c8a951]/10 blur-3xl" />
        <div className="absolute -bottom-40 -left-40 h-[32rem] w-[32rem] rounded-full bg-[#173f35]/5 blur-3xl" />

        <svg
          className="absolute right-0 top-24 h-[520px] w-[520px] opacity-[0.035]"
          viewBox="0 0 500 500"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="250"
            cy="250"
            r="200"
            stroke="#173f35"
            strokeWidth="1"
          />
          <circle
            cx="250"
            cy="250"
            r="150"
            stroke="#173f35"
            strokeWidth="1"
          />
          <circle
            cx="250"
            cy="250"
            r="100"
            stroke="#173f35"
            strokeWidth="1"
          />
          <path
            d="M50 250H450M250 50V450"
            stroke="#173f35"
            strokeWidth="1"
          />
        </svg>
      </div>

      {/* HEADER */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-10">
          <Link href="/student" className="group flex items-center gap-3">
            <div className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-2xl bg-[#173f35] shadow-sm">
              <div className="absolute inset-0 bg-gradient-to-br from-[#215b4c] to-[#102e27]" />

              <svg
                viewBox="0 0 48 48"
                className="relative h-7 w-7"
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

            <div className="hidden sm:block">
              <div className="text-[15px] font-bold tracking-tight text-[#173f35]">
                Asogli Hall
              </div>
              <div className="mt-1 text-[10px] font-medium uppercase tracking-[0.18em] text-slate-400">
                Student Portal
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-2 sm:flex">
              <div className="grid h-6 w-6 place-items-center rounded-full bg-[#173f35] text-white">
                <UserRound className="h-3.5 w-3.5" />
              </div>

              <span className="max-w-[180px] truncate text-xs font-semibold text-slate-600">
                {student.student_name}
              </span>
            </div>

            <form action="/api/auth/logout" method="post">
              <button
                type="submit"
                className="group inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
              >
                <LogOut className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* CONTENT */}
      <div className="relative z-10 mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
        {/* HERO */}
        <section className="mb-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#173f35]/10 bg-white px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#173f35] shadow-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-[#c8a951]" />
                Student Dashboard
              </div>

              <h1 className="max-w-3xl text-3xl font-bold tracking-[-0.035em] text-slate-950 sm:text-4xl lg:text-5xl">
                Welcome back,{" "}
                <span className="text-[#173f35]">
                  {student.student_name.split(" ")[0]}
                </span>
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
                Manage your Asogli Hall accommodation, view your room
                assignment, update your student details and report any
                accommodation problems.
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-400">
              <ShieldCheck className="h-4 w-4 text-[#173f35]" />
              Secure student account
            </div>
          </div>
        </section>

        {/* STUDENT SUMMARY STRIP */}
        <section className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_4px_20px_rgba(16,24,40,0.035)]">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#f8f2df] text-[#173f35]">
                <GraduationCap className="h-5 w-5" />
              </div>

              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                  Student ID
                </p>
                <p className="mt-1 truncate text-sm font-bold text-slate-900">
                  {student.student_id}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_4px_20px_rgba(16,24,40,0.035)]">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#eef6f3] text-[#173f35]">
                <Building2 className="h-5 w-5" />
              </div>

              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                  Programme
                </p>
                <p className="mt-1 truncate text-sm font-bold text-slate-900">
                  {student.programme}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_4px_20px_rgba(16,24,40,0.035)]">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#f4f1f8] text-[#173f35]">
                <GraduationCap className="h-5 w-5" />
              </div>

              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                  Academic Level
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  Level {student.level}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_4px_20px_rgba(16,24,40,0.035)]">
            <div className="flex items-center gap-3">
              <div
                className={[
                  "grid h-10 w-10 place-items-center rounded-xl",
                  currentAllocation
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-700",
                ].join(" ")}
              >
                {currentAllocation ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : (
                  <House className="h-5 w-5" />
                )}
              </div>

              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                  Accommodation
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {currentAllocation ? "Allocated" : "Not allocated"}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* MAIN GRID */}
        <section className="grid gap-6 lg:grid-cols-[1.45fr_0.75fr]">
          {/* ALLOCATION HERO */}
          <div
            className={[
              "relative overflow-hidden rounded-[2rem] p-7 shadow-[0_18px_50px_rgba(16,24,40,0.08)] sm:p-9",
              currentAllocation
                ? "bg-[#173f35]"
                : "border border-slate-200 bg-white",
            ].join(" ")}
          >
            {currentAllocation && (
              <>
                <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/5" />
                <div className="absolute -bottom-24 -left-12 h-64 w-64 rounded-full bg-[#c8a951]/10 blur-2xl" />

                <svg
                  className="absolute right-8 top-8 h-36 w-36 opacity-[0.08]"
                  viewBox="0 0 160 160"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle
                    cx="80"
                    cy="80"
                    r="60"
                    stroke="white"
                  />
                  <circle
                    cx="80"
                    cy="80"
                    r="42"
                    stroke="white"
                  />
                  <path
                    d="M35 80h90M80 35v90"
                    stroke="white"
                  />
                </svg>
              </>
            )}

            <div className="relative z-10">
              <div className="flex items-center justify-between gap-4">
                <div
                  className={[
                    "inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.15em]",
                    currentAllocation
                      ? "bg-white/10 text-white/75"
                      : "bg-[#f8f2df] text-[#173f35]",
                  ].join(" ")}
                >
                  <BedDouble className="h-3.5 w-3.5" />
                  Room Allocation
                </div>

                {currentAllocation && (
                  <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                    Active
                  </div>
                )}
              </div>

              {currentAllocation ? (
                <div className="mt-8">
                  <p className="text-xs font-medium uppercase tracking-[0.16em] text-white/45">
                    Your accommodation
                  </p>

                  <div className="mt-2 flex flex-wrap items-end gap-x-5 gap-y-2">
                    <h2 className="text-5xl font-bold tracking-[-0.05em] text-white sm:text-6xl">
                      {currentAllocation.block_code}-
                      {currentAllocation.room_number}
                    </h2>

                    <div className="mb-1 flex items-center gap-2 text-sm font-medium text-white/65">
                      <BedDouble className="h-4 w-4 text-[#c8a951]" />
                      Bed {currentAllocation.bed_number}
                    </div>
                  </div>

                  <div className="mt-7 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-white/35">
                        Block
                      </p>
                      <p className="mt-1 text-sm font-semibold text-white">
                        {currentAllocation.block_code}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-white/35">
                        Room
                      </p>
                      <p className="mt-1 text-sm font-semibold text-white">
                        {currentAllocation.room_number}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-white/35">
                        Bed
                      </p>
                      <p className="mt-1 text-sm font-semibold text-white">
                        {currentAllocation.bed_number}
                      </p>
                    </div>
                  </div>

                  <div className="mt-7 flex flex-wrap items-center gap-3">
                    <Link
                      href="/student/allocation"
                      className="group inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-[#173f35] transition hover:-translate-y-0.5 hover:bg-[#f8f2df]"
                    >
                      View allocation
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </Link>

                    <CancelAllocationButton studentId={student.id} />
                  </div>
                </div>
              ) : (
                <div className="mt-8 max-w-xl">
                  <h2 className="text-3xl font-bold tracking-[-0.035em] text-slate-950 sm:text-4xl">
                    Find your place at Asogli.
                  </h2>

                  <p className="mt-3 max-w-lg text-sm leading-6 text-slate-500">
                    You do not currently have an active room allocation.
                    Select an eligible room and bed from the accommodation
                    portal.
                  </p>

                  <Link
                    href="/student/allocation"
                    className="group mt-7 inline-flex items-center gap-2 rounded-xl bg-[#173f35] px-5 py-3.5 text-sm font-semibold text-white shadow-[0_10px_25px_rgba(23,63,53,0.18)] transition hover:-translate-y-0.5 hover:bg-[#12352d]"
                  >
                    Allocate a bed
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* PROFILE CARD */}
          <Link
            href="/student/profile"
            className="group relative overflow-hidden rounded-[2rem] border border-slate-200 bg-white p-7 shadow-[0_12px_35px_rgba(16,24,40,0.05)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_20px_45px_rgba(16,24,40,0.09)] sm:p-8"
          >
            <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#f8f2df]" />

            <div className="relative">
              <div className="flex items-center justify-between">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#eef6f3] text-[#173f35]">
                  <UserRound className="h-5 w-5" />
                </div>

                <div className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 text-slate-400 transition group-hover:border-[#173f35]/20 group-hover:bg-[#173f35] group-hover:text-white">
                  <ChevronRight className="h-4 w-4" />
                </div>
              </div>

              <h3 className="mt-8 text-xl font-bold tracking-tight text-slate-950">
                My Profile
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                View your student information and account details.
              </p>

              <div className="mt-7 space-y-3 border-t border-slate-100 pt-5">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs text-slate-400">
                    Student ID
                  </span>
                  <span className="text-xs font-semibold text-slate-700">
                    {student.student_id}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs text-slate-400">
                    Level
                  </span>
                  <span className="text-xs font-semibold text-slate-700">
                    {student.level}
                  </span>
                </div>
              </div>
            </div>
          </Link>
        </section>

        {/* QUICK ACTIONS */}
        <section className="mt-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                Quick access
              </p>

              <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-950">
                Student services
              </h2>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {/* ROOM ALLOCATION */}
            <Link
              href="/student/allocation"
              className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_4px_20px_rgba(16,24,40,0.035)] transition hover:-translate-y-0.5 hover:border-[#173f35]/20 hover:shadow-[0_12px_30px_rgba(16,24,40,0.07)]"
            >
              <div className="flex items-center gap-4">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#173f35] text-white">
                  <BedDouble className="h-5 w-5" />
                </div>

                <div>
                  <p className="text-sm font-bold text-slate-950">
                    Room Allocation
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    View or select an available bed.
                  </p>
                </div>
              </div>

              <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-1 group-hover:text-[#173f35]" />
            </Link>

            {/* PROFILE */}
            <Link
              href="/student/profile"
              className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_4px_20px_rgba(16,24,40,0.035)] transition hover:-translate-y-0.5 hover:border-[#c8a951]/40 hover:shadow-[0_12px_30px_rgba(16,24,40,0.07)]"
            >
              <div className="flex items-center gap-4">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#f8f2df] text-[#173f35]">
                  <UserRound className="h-5 w-5" />
                </div>

                <div>
                  <p className="text-sm font-bold text-slate-950">
                    Student Profile
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Review your personal information.
                  </p>
                </div>
              </div>

              <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-1 group-hover:text-[#173f35]" />
            </Link>

            {/* ROOMMATES */}
            <Link
              href="/student/roommates"
              className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_4px_20px_rgba(16,24,40,0.035)] transition hover:-translate-y-0.5 hover:border-[#c8a951]/40 hover:shadow-[0_12px_30px_rgba(16,24,40,0.07)]"
            >
              <div className="flex items-center gap-4">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#173f35] text-white">
                  <Users className="h-5 w-5" />
                </div>

                <div>
                  <p className="text-sm font-bold text-slate-950">
                    Roommate Preferences
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Choose who you want to room with.
                  </p>
                </div>
              </div>

              <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-1 group-hover:text-[#173f35]" />
            </Link>

            {/* REPORT PROBLEM */}
            <Link
              href="/student/support/new"
              className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_4px_20px_rgba(16,24,40,0.035)] transition hover:-translate-y-0.5 hover:border-red-200 hover:shadow-[0_12px_30px_rgba(16,24,40,0.07)]"
            >
              <div className="flex items-center gap-4">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-red-50 text-red-700">
                  <AlertCircle className="h-5 w-5" />
                </div>

                <div>
                  <p className="text-sm font-bold text-slate-950">
                    Report a Problem
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Report maintenance or accommodation issues.
                  </p>
                </div>
              </div>

              <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-1 group-hover:text-red-700" />
            </Link>

            {/* MY REPORTS */}
            <Link
              href="/student/support"
              className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_4px_20px_rgba(16,24,40,0.035)] transition hover:-translate-y-0.5 hover:border-[#173f35]/20 hover:shadow-[0_12px_30px_rgba(16,24,40,0.07)]"
            >
              <div className="flex items-center gap-4">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#eef6f3] text-[#173f35]">
                  <MessageSquareText className="h-5 w-5" />
                </div>

                <div>
                  <p className="text-sm font-bold text-slate-950">
                    My Reports
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Track submitted problems and responses.
                  </p>
                </div>
              </div>

              <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-1 group-hover:text-[#173f35]" />
            </Link>
          </div>
        </section>

        {/* SUPPORT NOTICE */}
        <section className="mt-6 overflow-hidden rounded-2xl border border-[#173f35]/10 bg-[#173f35] p-5 shadow-[0_10px_30px_rgba(23,63,53,0.08)] sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10 text-[#c8a951]">
                <MessageSquareText className="h-5 w-5" />
              </div>

              <div>
                <p className="text-sm font-bold text-white">
                  Having a problem in the Hall?
                </p>

                <p className="mt-1 max-w-2xl text-xs leading-5 text-white/60">
                  Submit a support report and the Hall administration will
                  track it through acknowledgement, investigation and
                  resolution.
                </p>
              </div>
            </div>

            <Link
              href="/student/support/new"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-xs font-bold text-[#173f35] transition hover:bg-[#f8f2df]"
            >
              Report an issue
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        {/* FOOTER STATUS */}
        <footer className="mt-10 flex flex-col gap-3 border-t border-slate-200/80 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-3.5 w-3.5 text-[#173f35]" />
            Your account is protected by Asogli Hall authentication.
          </div>

          <div className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5" />
            University of Health and Allied Sciences
          </div>
        </footer>
      </div>
    </main>
  );
}