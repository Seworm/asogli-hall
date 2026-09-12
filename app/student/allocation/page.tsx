import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AllocationSelector from "./AllocationSelector";

type Bed = {
  bed_id: string;
  room_id: string;
  block_code: string;
  block_name: string;
  room_number: string;
  bed_number: number;
  room_gender_rule: "any" | "male_only" | "female_only";
  capacity: number;
};

export default async function StudentAllocationPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: student, error: studentError } = await supabase
    .from("students")
    .select(
      "id, student_id, student_name, level, programme, gender, eligible, is_active"
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (studentError || !student || !student.is_active) {
    redirect("/login");
  }

  /*
   * Allocation is only available to eligible students.
   */
  if (!student.eligible) {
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

        <div className="mx-auto max-w-3xl px-6 py-16">
          <section className="rounded-2xl border border-red-200 bg-red-50 p-8">
            <p className="text-xs font-semibold uppercase tracking-wide text-red-700">
              Allocation unavailable
            </p>

            <h2 className="mt-2 text-2xl font-bold text-red-950">
              You are not currently eligible for accommodation allocation.
            </h2>

            <p className="mt-3 leading-7 text-red-800">
              Your student record has been marked as ineligible for room
              allocation. Please contact the appropriate hall or MSA
              administrator if you believe this is incorrect.
            </p>

            <a
              href="/student"
              className="mt-6 inline-flex rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Return to dashboard
            </a>
          </section>
        </div>
      </main>
    );
  }

  /*
   * Gender is mandatory before allocation.
   *
   * Do not merely display a warning.
   * Do not call available_beds().
   * Do not render AllocationSelector().
   */
  if (student.gender === null) {
    redirect("/student/profile");
  }

  /*
   * Check whether the student already has an active allocation.
   */
  const { data: allocation, error: allocationError } =
    await supabase.rpc("my_allocation");

  if (allocationError) {
    console.error("Unable to load student allocation:", allocationError);
  }

  const currentAllocation = allocation?.[0] ?? null;

  /*
   * A student with an active allocation must not receive
   * another set of available beds.
   */
  if (currentAllocation) {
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

        <div className="mx-auto max-w-4xl px-6 py-16">
          <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-7">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              Current Allocation
            </p>

            <h2 className="mt-2 text-2xl font-bold text-emerald-950">
              {currentAllocation.room_code}
            </h2>

            <p className="mt-1 text-emerald-800">
              Bed {currentAllocation.bed_number}
            </p>

            <a
              href="/student"
              className="mt-5 inline-flex rounded-xl bg-emerald-900 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Return to dashboard
            </a>
          </section>
        </div>
      </main>
    );
  }

  /*
   * Gender is now guaranteed non-null.
   *
   * This means the RPC receives either:
   *   male
   *   female
   *
   * and never NULL.
   */
  const { data: beds, error: bedsError } = await supabase.rpc(
    "available_beds",
    {
      p_block_code: null,
      p_gender: student.gender,
    }
  );

  const availableBeds = (beds ?? []) as Bed[];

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

      <div className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-8">
          <p className="text-sm text-slate-500">
            Student Accommodation
          </p>

          <h2 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">
            Room Allocation
          </h2>

          <p className="mt-2 text-slate-600">
            Select an available bed for your Asogli Hall accommodation.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Student
            </p>

            <p className="mt-2 font-semibold text-slate-950">
              {student.student_name}
            </p>

            <p className="mt-1 text-sm text-slate-500">
              {student.student_id}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Gender
            </p>

            <p className="mt-2 font-semibold capitalize text-slate-950">
              {student.gender}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Compatible Available Beds
            </p>

            <p className="mt-2 text-2xl font-bold text-slate-950">
              {availableBeds.length}
            </p>
          </div>
        </div>

        {bedsError ? (
          <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-6">
            <h3 className="font-semibold text-red-950">
              Unable to load available beds
            </h3>

            <p className="mt-2 text-sm text-red-800">
              Please return to the dashboard and try again.
            </p>
          </div>
        ) : availableBeds.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-6">
            <h3 className="font-semibold text-amber-950">
              No compatible beds are currently available
            </h3>

            <p className="mt-2 text-sm leading-6 text-amber-800">
              There are currently no available beds compatible with your
              accommodation category. Please check again later or contact the
              hall administrator.
            </p>
          </div>
        ) : (
          <div className="mt-8">
            <AllocationSelector
              beds={availableBeds}
              studentId={student.id}
              studentGender={student.gender}
            />
          </div>
        )}
      </div>
    </main>
  );
}