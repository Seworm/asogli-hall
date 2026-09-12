import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CancelAllocationButton from "./allocation/CancelAllocationButton/CancelAllocationButton";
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
      "student_id, student_name, level, programme, gender, is_active"
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !student || !student.is_active) {
    redirect("/login");
  }

  const { data: allocation } = await supabase.rpc("my_allocation");

  const currentAllocation = allocation?.[0] ?? null;

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              University of Health and Allied Sciences
            </p>

            <h1 className="mt-1 text-xl font-bold text-slate-950">
              Asogli Hall
            </h1>
          </div>

          <form action="/api/auth/logout" method="post">
            <button
              type="submit"
              className="text-sm font-semibold text-slate-600 hover:text-slate-950"
            >
              Sign out
            </button>
          </form>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-8">
          <p className="text-sm text-slate-500">Student Dashboard</p>

          <h2 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">
            Welcome, {student.student_name}
          </h2>

          <p className="mt-2 text-slate-600">
            Manage your Asogli Hall accommodation.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Student ID
            </p>

            <p className="mt-2 font-semibold text-slate-950">
              {student.student_id}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Programme
            </p>

            <p className="mt-2 font-semibold text-slate-950">
              {student.programme}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Level
            </p>

            <p className="mt-2 font-semibold text-slate-950">
              Level {student.level}
            </p>
          </div>
        </div>

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Room Allocation
              </p>

             {currentAllocation ? (
  <>
    <h3 className="mt-2 text-2xl font-bold text-slate-950">
      {currentAllocation.block_code}-{currentAllocation.room_number}
    </h3>

    <p className="mt-1 text-slate-600">
      Bed {currentAllocation.bed_number}
    </p>

    <CancelAllocationButton
      allocationId={currentAllocation.allocation_id}
    />
  </>
) : (
  <>
    <h3 className="mt-2 text-2xl font-bold text-slate-950">
      Not allocated
    </h3>

    <p className="mt-1 text-slate-600">
      You do not currently have an active room allocation.
    </p>
  </>
)}
            </div>

            {!currentAllocation && (
              <Link
                href="/student/allocation"
                className="inline-flex items-center justify-center rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Allocate a bed
              </Link>
            )}
          </div>
        </section>

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <Link
            href="/student/profile"
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-slate-400"
          >
            <p className="font-semibold text-slate-950">
              My Profile
            </p>

            <p className="mt-2 text-sm leading-6 text-slate-600">
              View your student information and account details.
            </p>
          </Link>

          <Link
            href="/student/allocation"
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-slate-400"
          >
            <p className="font-semibold text-slate-950">
              Room Allocation
            </p>

            <p className="mt-2 text-sm leading-6 text-slate-600">
              View your allocation or select an available bed.
            </p>
          </Link>
        </div>
      </div>
    </main>
  );
}