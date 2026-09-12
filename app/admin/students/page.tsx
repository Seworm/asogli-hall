import { createClient } from "@/lib/supabase/server";

type Student = {
  id: string;
  student_id: string;
  student_name: string;
  level: number;
  programme: string;
  gender: "male" | "female" | null;
  eligible: boolean;
  activated: boolean;
};

export default async function AdminStudentsPage() {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc(
    "admin_students",
    {
      p_level: null,
      p_programme: null,
      p_eligible: null,
      p_activated: null,
    }
  );

  if (error) {
    throw new Error(
      `Failed to load students: ${error.message}`
    );
  }

  const students = (data ?? []) as Student[];

  const total = students.length;

  const activated = students.filter(
    (student) => student.activated
  ).length;

  const unactivated = total - activated;

  const genderRecorded = students.filter(
    (student) => student.gender !== null
  ).length;

  const genderMissing = total - genderRecorded;

  return (
    <div className="space-y-8">
      {/* HEADER */}

      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Student Management
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Review student eligibility, activation, gender and
          accommodation status.
        </p>
      </div>

      {/* SUMMARY */}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total students
          </div>

          <div className="mt-2 text-3xl font-bold">
            {total}
          </div>
        </div>

        <div className="rounded-2xl border bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Activated
          </div>

          <div className="mt-2 text-3xl font-bold">
            {activated}
          </div>

          <p className="mt-1 text-xs text-slate-500">
            {unactivated} not activated
          </p>
        </div>

        <div className="rounded-2xl border bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Gender recorded
          </div>

          <div className="mt-2 text-3xl font-bold">
            {genderRecorded}
          </div>
        </div>

        <div className="rounded-2xl border bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Gender missing
          </div>

          <div className="mt-2 text-3xl font-bold">
            {genderMissing}
          </div>

          {genderMissing > 0 && (
            <p className="mt-1 text-xs font-semibold text-amber-600">
              Action required
            </p>
          )}
        </div>
      </div>

      {/* STUDENT TABLE */}

      <section className="rounded-2xl border bg-white">
        <div className="border-b p-6">
          <h2 className="text-lg font-bold">
            Student directory
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Select a student to view and manage their record.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-6 py-3">
                  Student
                </th>

                <th className="px-6 py-3">
                  Level
                </th>

                <th className="px-6 py-3">
                  Programme
                </th>

                <th className="px-6 py-3">
                  Gender
                </th>

                <th className="px-6 py-3">
                  Eligible
                </th>

                <th className="px-6 py-3">
                  Activation
                </th>

                <th className="px-6 py-3">
                </th>
              </tr>
            </thead>

            <tbody className="divide-y">
              {students.map((student) => (
                <tr
                  key={student.id}
                  className="hover:bg-slate-50"
                >
                  <td className="px-6 py-4">
                    <div className="font-semibold">
                      {student.student_name}
                    </div>

                    <div className="mt-1 text-xs text-slate-500">
                      {student.student_id}
                    </div>
                  </td>

                  <td className="px-6 py-4">
                    {student.level}
                  </td>

                  <td className="px-6 py-4">
                    {student.programme}
                  </td>

                  <td className="px-6 py-4">
                    {student.gender ? (
                      <span className="capitalize">
                        {student.gender}
                      </span>
                    ) : (
                      <span className="font-semibold text-amber-600">
                        Not recorded
                      </span>
                    )}
                  </td>

                  <td className="px-6 py-4">
                    {student.eligible ? (
                      <span className="font-semibold text-green-700">
                        Yes
                      </span>
                    ) : (
                      <span className="font-semibold text-red-600">
                        No
                      </span>
                    )}
                  </td>

                  <td className="px-6 py-4">
                    {student.activated ? (
                      <span className="font-semibold text-green-700">
                        Activated
                      </span>
                    ) : (
                      <span className="font-semibold text-amber-600">
                        Not activated
                      </span>
                    )}
                  </td>

                  <td className="px-6 py-4 text-right">
                    <a
                      href={`/admin/students/${student.id}`}
                      className="font-semibold text-slate-900 hover:underline"
                    >
                      View
                    </a>
                  </td>
                </tr>
              ))}

              {students.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-10 text-center text-sm text-slate-500"
                  >
                    No students found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}