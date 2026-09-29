import { createClient } from "@/lib/supabase/server";
import StudentsControlPanel from "./StudentsControlPanel";
import OnboardingResetPanel from "./OnboardingResetPanel";

type StudentRpcRow = {
  student_uuid: string;
  student_id: string;
  student_name: string;
  level: number | string;
  programme: string;
  gender: "male" | "female" | null;
  eligible: boolean;
  access_code_used: boolean;
  activated_at: string | null;
  is_active: boolean;
  user_id: string | null;
};

type Student = {
  id: string;
  student_id: string;
  student_name: string;
  level: number;
  programme: string;
  gender: "male" | "female" | null;
  eligible: boolean;
  activated: boolean;
  allocated: boolean;
};

export default async function AdminStudentsPage() {
  const supabase = await createClient();

  const [
    { data: studentData, error: studentsError },
    { data: allocationData, error: allocationError },
    { data: userData },
  ] = await Promise.all([
    supabase.rpc("admin_students", {
      p_level: null,
      p_programme: null,
      p_eligible: null,
      p_activated: null,
    }),

    supabase
      .from("allocations")
      .select("student_id")
      .eq("status", "active"),

    supabase.auth.getUser(),
  ]);

  const currentUserId = userData.user?.id ?? null;

  const { data: profile } = currentUserId
    ? await supabase
        .from("profiles")
        .select("role")
        .eq("id", currentUserId)
        .maybeSingle()
    : { data: null };

  if (studentsError) {
    throw new Error(
      `Failed to load students: ${studentsError.message}`
    );
  }

  if (allocationError) {
    throw new Error(
      `Failed to load accommodation status: ${allocationError.message}`
    );
  }

  const allocatedStudentIds = new Set(
    (allocationData ?? []).map(
      (allocation) => allocation.student_id
    )
  );

  const students: Student[] = (
  (studentData ?? []) as StudentRpcRow[]
).map((student) => ({
  id: student.student_uuid,
  student_id: student.student_id,
  student_name: student.student_name,
  level: Number(student.level),
  programme: student.programme,
  gender: student.gender,
  eligible: student.eligible,
  activated: student.access_code_used,
  allocated: allocatedStudentIds.has(student.student_uuid),
}));

  const total = students.length;

  const activated = students.filter(
    (student) => student.activated
  ).length;

  const unactivated = total - activated;

  const genderRecorded = students.filter(
    (student) => student.gender !== null
  ).length;

  const genderMissing = total - genderRecorded;

  const eligible = students.filter(
    (student) => student.eligible
  ).length;

  const notEligible = total - eligible;

  const male = students.filter(
    (student) => student.gender === "male"
  ).length;

  const female = students.filter(
    (student) => student.gender === "female"
  ).length;

  const allocated = students.filter(
    (student) => student.allocated
  ).length;

  const unallocated = students.filter(
    (student) => !student.allocated
  ).length;

  const programmes = Array.from(
    new Set(
      students
        .map((student) => student.programme)
        .filter(Boolean)
    )
  ).sort((a, b) => a.localeCompare(b));

  const levels = Array.from(
    new Set(students.map((student) => student.level))
  ).sort((a, b) => a - b);

  const isAdmin =
    profile?.role === "admin" || profile?.role === "super_admin";

  return (
    <div className="space-y-7">
      {/* =========================================================
          PAGE HERO
      ========================================================== */}
      <section className="relative overflow-hidden rounded-[28px] bg-[#0b2721] shadow-[0_20px_60px_rgba(11,39,33,0.16)]">
        {/* Decorative background */}
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -right-24 -top-32 h-80 w-80 rounded-full bg-[#c8a951]/10 blur-3xl" />

          <div className="absolute -bottom-40 left-1/3 h-80 w-80 rounded-full bg-[#2a705d]/15 blur-3xl" />

          <div
            className="absolute inset-0 opacity-[0.035]"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,.8) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.8) 1px, transparent 1px)",
              backgroundSize: "34px 34px",
            }}
          />
        </div>

        <div className="relative flex flex-col gap-8 px-6 py-7 sm:px-8 sm:py-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
                <span className="relative h-2 w-2 rounded-full bg-emerald-400" />
              </span>

              <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-white/50">
                Student operations
              </span>
            </div>

            <h1 className="text-3xl font-bold tracking-[-0.035em] text-white sm:text-4xl">
              Student directory
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-6 text-white/45">
              Monitor student readiness, eligibility,
              activation, gender and accommodation status
              from one operational console.
            </p>

            {isAdmin && (
              <div className="mt-6">
                <OnboardingResetPanel />
              </div>
            )}
          </div>

          {/* Abstract student record illustration */}
          <div className="hidden shrink-0 lg:block">
            <div className="relative h-32 w-40">
              <svg
                viewBox="0 0 180 140"
                className="h-full w-full"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="22"
                  y="32"
                  width="136"
                  height="86"
                  rx="10"
                  stroke="rgba(255,255,255,0.18)"
                  strokeWidth="2"
                />

                <path
                  d="M35 32V22C35 16.477 39.477 12 45 12h90c5.523 0 10 4.477 10 10v10"
                  stroke="rgba(200,169,81,0.65)"
                  strokeWidth="2"
                />

                <circle
                  cx="52"
                  cy="61"
                  r="12"
                  fill="rgba(200,169,81,0.14)"
                  stroke="rgba(200,169,81,0.55)"
                  strokeWidth="2"
                />

                <path
                  d="M43 89c2.5-8 8-12 17-12s14.5 4 17 12"
                  stroke="rgba(255,255,255,0.3)"
                  strokeWidth="2"
                  strokeLinecap="round"
                />

                <rect
                  x="91"
                  y="52"
                  width="45"
                  height="5"
                  rx="2.5"
                  fill="rgba(255,255,255,0.16)"
                />

                <rect
                  x="91"
                  y="64"
                  width="34"
                  height="5"
                  rx="2.5"
                  fill="rgba(255,255,255,0.09)"
                />

                <rect
                  x="91"
                  y="88"
                  width="44"
                  height="18"
                  rx="6"
                  fill="rgba(200,169,81,0.10)"
                  stroke="rgba(200,169,81,0.25)"
                />
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================
          KPI STRIP
      ========================================================== */}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        <MetricCard
          label="Total students"
          value={total}
          description="Records in directory"
          tone="green"
        />

        <MetricCard
          label="Activated"
          value={activated}
          description={`${unactivated} still pending`}
          tone="gold"
        />

        <MetricCard
          label="Gender recorded"
          value={genderRecorded}
          description={`${genderMissing} missing`}
          tone={genderMissing > 0 ? "amber" : "green"}
        />

        <MetricCard
          label="Eligible"
          value={eligible}
          description={`${notEligible} not eligible`}
          tone="blue"
        />

        <MetricCard
          label="Allocated"
          value={allocated}
          description={`${unallocated} awaiting bed`}
          tone={allocated > 0 ? "green" : "amber"}
        />

        <MetricCard
          label="Gender split"
          value={`${male}/${female}`}
          description="Male / female"
          tone="purple"
        />
      </section>

      {/* =========================================================
          OPERATIONS CONSOLE
      ========================================================== */}
      <StudentsControlPanel
        students={students}
        programmes={programmes}
        levels={levels}
      />
    </div>
  );
}

/* ===============================================================
   METRIC CARD
================================================================ */

function MetricCard({
  label,
  value,
  description,
  tone,
}: {
  label: string;
  value: number | string;
  description: string;
  tone:
    | "green"
    | "gold"
    | "amber"
    | "blue"
    | "purple";
}) {
  const iconClasses = {
    green: "bg-emerald-50 text-emerald-700",
    gold: "bg-[#f8f2df] text-[#92751e]",
    amber: "bg-amber-50 text-amber-700",
    blue: "bg-blue-50 text-blue-700",
    purple: "bg-violet-50 text-violet-700",
  };

  const symbols = {
    green: "✓",
    gold: "◆",
    amber: "!",
    blue: "●",
    purple: "M",
  };

  return (
    <div className="group rounded-[20px] border border-slate-200/80 bg-white p-5 shadow-[0_8px_25px_rgba(16,24,40,0.035)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_35px_rgba(16,24,40,0.07)]">
      <div className="flex items-start justify-between gap-3">
        <div
          className={[
            "grid h-9 w-9 place-items-center rounded-xl text-[10px] font-bold",
            iconClasses[tone],
          ].join(" ")}
        >
          {symbols[tone]}
        </div>

        <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-300">
          Live
        </span>
      </div>

      <div className="mt-5">
        <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400">
          {label}
        </p>

        <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          {value}
        </p>

        <p className="mt-1 text-[10px] text-slate-400">
          {description}
        </p>
      </div>
    </div>
  );
}