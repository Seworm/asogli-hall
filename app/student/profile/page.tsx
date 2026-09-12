import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import GenderSelector from "./GenderSelector";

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
      "id, student_id, student_name, level, programme, gender, phone, is_active, activated_at"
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

          <a
            href="/student"
            className="text-sm font-semibold text-slate-600 hover:text-slate-950"
          >
            Dashboard
          </a>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-6 py-10">
        <div className="mb-8">
          <p className="text-sm text-slate-500">Student Profile</p>

          <h2 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">
            My Information
          </h2>

          <p className="mt-2 text-slate-600">
            View and manage the student information associated with your
            Asogli Hall account.
          </p>
        </div>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-6 py-5">
            <h3 className="font-semibold text-slate-950">
              Student Information
            </h3>
          </div>

          <div className="grid gap-px bg-slate-200 sm:grid-cols-2">
            <div className="bg-white p-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Student ID
              </p>

              <p className="mt-2 font-semibold text-slate-950">
                {student.student_id}
              </p>
            </div>

            <div className="bg-white p-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Full Name
              </p>

              <p className="mt-2 font-semibold text-slate-950">
                {student.student_name}
              </p>
            </div>

            <div className="bg-white p-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Programme
              </p>

              <p className="mt-2 font-semibold text-slate-950">
                {student.programme}
              </p>
            </div>

            <div className="bg-white p-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Level
              </p>

              <p className="mt-2 font-semibold text-slate-950">
                Level {student.level}
              </p>
            </div>

            <div className="bg-white p-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Gender
              </p>

              <p className="mt-2 font-semibold capitalize text-slate-950">
                {student.gender ?? "Not provided"}
              </p>

              <GenderSelector
                studentId={student.id}
                currentGender={student.gender}
                locked={genderLocked}
              />
            </div>

            <div className="bg-white p-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Phone
              </p>

              <p className="mt-2 font-semibold text-slate-950">
                {student.phone ?? "Not provided"}
              </p>
            </div>
          </div>
        </section>

        {!student.gender && (
          <section className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-6">
            <p className="text-sm font-semibold text-red-900">
              Action required
            </p>

            <p className="mt-2 text-sm leading-6 text-red-800">
              You must provide your gender before you can proceed with bed
              allocation.
            </p>
          </section>
        )}

        {student.gender && !genderLocked && (
          <section className="mt-6 rounded-2xl border border-green-200 bg-green-50 p-6">
            <p className="text-sm font-semibold text-green-900">
              Profile requirement completed
            </p>

            <p className="mt-2 text-sm leading-6 text-green-800">
              Your gender has been recorded. You can now proceed to bed
              allocation.
            </p>

            <a
              href="/student/allocation"
              className="mt-4 inline-flex rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Continue to bed allocation
            </a>
          </section>
        )}

        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Account Status
          </p>

          <div className="mt-3 flex items-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full bg-green-500" />

            <span className="font-semibold text-slate-950">
              Active
            </span>
          </div>

          {student.activated_at && (
            <p className="mt-2 text-sm text-slate-500">
              Account activated on{" "}
              {new Date(student.activated_at).toLocaleDateString()}
            </p>
          )}
        </section>

        <div className="mt-8">
          <a
            href="/student"
            className="inline-flex items-center rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Back to Dashboard
          </a>
        </div>
      </div>
    </main>
  );
}