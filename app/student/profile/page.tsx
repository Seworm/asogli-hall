import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  LockKeyhole,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import GenderSelector from "./GenderSelector";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

export default async function StudentProfilePage() {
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
      "id, student_id, student_name, level, programme, gender, phone, is_active, activated_at",
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !student || !student.is_active) {
    redirect("/login");
  }

  const { data: activeAllocation } = await supabase
    .from("allocations")
    .select("id")
    .eq("student_id", student.id)
    .eq("status", "active")
    .maybeSingle();

  const genderLocked = Boolean(activeAllocation);

  return (
    <main className="min-h-screen bg-[#f7f8fc] text-slate-950">
      {/* BACKGROUND DECORATION */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -right-40 -top-40 h-[30rem] w-[30rem] rounded-full bg-[#c8a951]/10 blur-3xl" />
        <div className="absolute -bottom-40 -left-40 h-[30rem] w-[30rem] rounded-full bg-[#173f35]/5 blur-3xl" />

        <svg
          className="absolute right-0 top-28 h-[500px] w-[500px] opacity-[0.035]"
          viewBox="0 0 500 500"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="250"
            cy="250"
            r="200"
            stroke="#173f35"
          />
          <circle
            cx="250"
            cy="250"
            r="150"
            stroke="#173f35"
          />
          <circle
            cx="250"
            cy="250"
            r="100"
            stroke="#173f35"
          />
          <path
            d="M50 250H450M250 50V450"
            stroke="#173f35"
          />
        </svg>
      </div>

      {/* HEADER */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-10">
          <Link
            href="/student"
            className="group flex items-center gap-3"
          >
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

          <Link
            href="/student"
            className="group inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-[#173f35]/20 hover:bg-[#eef6f3] hover:text-[#173f35]"
          >
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
            Dashboard
          </Link>
        </div>
      </header>

      {/* CONTENT */}
      <div className="relative z-10 mx-auto max-w-6xl px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
        {/* HERO */}
        <section className="mb-8">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#173f35]/10 bg-white px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#173f35] shadow-sm">
            <UserRound className="h-3.5 w-3.5" />
            Student Profile
          </div>

          <h1 className="text-3xl font-bold tracking-[-0.04em] text-slate-950 sm:text-4xl">
            My information
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
            Review the student information associated with your
            Asogli Hall account and complete any required profile
            details.
          </p>
        </section>

        {/* PROFILE HERO */}
        <section className="relative mb-6 overflow-hidden rounded-[2rem] bg-[#173f35] p-7 shadow-[0_18px_50px_rgba(16,24,40,0.10)] sm:p-9">
          <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/5" />
          <div className="absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-[#c8a951]/10 blur-2xl" />

          <svg
            className="absolute right-8 top-8 h-40 w-40 opacity-[0.08]"
            viewBox="0 0 160 160"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="80"
              cy="80"
              r="62"
              stroke="white"
            />
            <circle
              cx="80"
              cy="80"
              r="45"
              stroke="white"
            />
            <path
              d="M35 80h90M80 35v90"
              stroke="white"
            />
          </svg>

          <div className="relative z-10 flex flex-col gap-7 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-5">
              <div className="grid h-16 w-16 shrink-0 place-items-center rounded-[1.25rem] bg-white/10 text-[#c8a951] ring-1 ring-white/10">
                <UserRound className="h-7 w-7" />
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/40">
                  Student
                </p>

                <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  {student.student_name}
                </h2>

                <p className="mt-1 text-sm text-white/55">
                  {student.student_id}
                </p>
              </div>
            </div>

            <div className="flex w-fit items-center gap-2 rounded-full bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-300/10">
              <span className="h-2 w-2 rounded-full bg-emerald-300" />
              Active account
            </div>
          </div>
        </section>

        {/* INFORMATION */}
        <section className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-[0_10px_35px_rgba(16,24,40,0.05)]">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-6 py-6 sm:flex-row sm:items-center sm:px-8">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#c8a951]">
                Account information
              </p>

              <h3 className="mt-1 text-lg font-bold tracking-tight text-slate-950">
                Student details
              </h3>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-400">
              <ShieldCheck className="h-4 w-4 text-[#173f35]" />
              Verified account
            </div>
          </div>

          <div className="grid gap-px bg-slate-100 sm:grid-cols-2 lg:grid-cols-3">
            {/* STUDENT ID */}
            <div className="bg-white p-6">
              <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-[#f8f2df] text-[#173f35]">
                <GraduationCap className="h-5 w-5" />
              </div>

              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                Student ID
              </p>

              <p className="mt-2 break-all text-sm font-bold text-slate-900">
                {student.student_id}
              </p>
            </div>

            {/* NAME */}
            <div className="bg-white p-6">
              <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-[#eef6f3] text-[#173f35]">
                <UserRound className="h-5 w-5" />
              </div>

              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                Full Name
              </p>

              <p className="mt-2 text-sm font-bold text-slate-900">
                {student.student_name}
              </p>
            </div>

            {/* PROGRAMME */}
            <div className="bg-white p-6">
              <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-[#f4f1f8] text-[#173f35]">
                <GraduationCap className="h-5 w-5" />
              </div>

              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                Programme
              </p>

              <p className="mt-2 text-sm font-bold text-slate-900">
                {student.programme}
              </p>
            </div>

            {/* LEVEL */}
            <div className="bg-white p-6">
              <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-[#eef6f3] text-[#173f35]">
                <GraduationCap className="h-5 w-5" />
              </div>

              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                Academic Level
              </p>

              <p className="mt-2 text-sm font-bold text-slate-900">
                Level {student.level}
              </p>
            </div>

            {/* GENDER */}
            <div className="bg-white p-6">
              <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-[#f8f2df] text-[#173f35]">
                <UserRound className="h-5 w-5" />
              </div>

              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                Gender
              </p>

              <p className="mt-2 text-sm font-bold capitalize text-slate-900">
                {student.gender ?? "Not provided"}
              </p>

              <GenderSelector
                studentId={student.id}
                currentGender={student.gender}
                locked={genderLocked}
              />

              {genderLocked && (
                <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-400">
                  <LockKeyhole className="h-3.5 w-3.5" />
                  Locked while allocation is active
                </div>
              )}
            </div>

            {/* PHONE */}
            <div className="bg-white p-6">
              <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-[#eef6f3] text-[#173f35]">
                <Phone className="h-5 w-5" />
              </div>

              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                Phone Number
              </p>

              <p className="mt-2 text-sm font-bold text-slate-900">
                {student.phone ?? "Not provided"}
              </p>
            </div>
          </div>
        </section>

        {/* ACTION STATUS */}
        {!student.gender ? (
          <section className="mt-6 overflow-hidden rounded-[1.75rem] border border-red-200 bg-white shadow-sm">
            <div className="border-l-4 border-red-500 p-6 sm:p-7">
              <div className="flex items-start gap-4">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-red-50 text-red-600">
                  <UserRound className="h-5 w-5" />
                </div>

                <div>
                  <p className="text-sm font-bold text-red-900">
                    Action required
                  </p>

                  <p className="mt-1 max-w-2xl text-sm leading-6 text-red-800/80">
                    Your gender must be recorded before you can
                    proceed with bed allocation. Select your gender
                    above to continue.
                  </p>
                </div>
              </div>
            </div>
          </section>
        ) : !genderLocked ? (
          <section className="mt-6 overflow-hidden rounded-[1.75rem] border border-emerald-200 bg-white shadow-sm">
            <div className="border-l-4 border-emerald-500 p-6 sm:p-7">
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                <div className="flex items-start gap-4">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>

                  <div>
                    <p className="text-sm font-bold text-emerald-900">
                      Profile requirement completed
                    </p>

                    <p className="mt-1 max-w-2xl text-sm leading-6 text-emerald-800/80">
                      Your gender has been recorded. You can now
                      proceed to bed allocation.
                    </p>
                  </div>
                </div>

                <Link
                  href="/student/allocation"
                  className="group inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#173f35] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#12352d]"
                >
                  Continue
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            </div>
          </section>
        ) : (
          <section className="mt-6 rounded-[1.75rem] border border-[#173f35]/10 bg-[#eef6f3] p-6 sm:p-7">
            <div className="flex items-start gap-4">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-[#173f35] shadow-sm">
                <LockKeyhole className="h-5 w-5" />
              </div>

              <div>
                <p className="text-sm font-bold text-[#173f35]">
                  Profile locked for accommodation
                </p>

                <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">
                  Your gender information is locked because you
                  currently have an active accommodation allocation.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* ACCOUNT STATUS */}
        <section className="mt-6 rounded-[1.75rem] border border-slate-200 bg-white p-6 shadow-[0_8px_30px_rgba(16,24,40,0.04)] sm:p-7">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="h-5 w-5" />
              </div>

              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-slate-400">
                  Account status
                </p>

                <p className="mt-1 text-sm font-bold text-slate-950">
                  Active
                </p>
              </div>
            </div>

            {student.activated_at && (
              <div className="text-left sm:text-right">
                <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-slate-400">
                  Activated
                </p>

                <p className="mt-1 text-sm font-semibold text-slate-700">
                  {formatDate(student.activated_at)}
                </p>
              </div>
            )}
          </div>
        </section>

        {/* FOOTER ACTION */}
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/student"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#173f35]/20 hover:bg-[#eef6f3] hover:text-[#173f35]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>

          {student.gender && !genderLocked && (
            <Link
              href="/student/allocation"
              className="group inline-flex items-center justify-center gap-2 rounded-xl bg-[#173f35] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#12352d]"
            >
              Room Allocation
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}