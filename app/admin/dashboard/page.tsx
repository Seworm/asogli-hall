import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BedDouble,
  Building2,
  CheckCircle2,
  CircleAlert,
  DoorOpen,
  GraduationCap,
  LayoutDashboard,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";

type Bed = {
  id: string;
  status: "available" | "occupied" | "maintenance" | "inactive";
  room_id: string;
};

type Room = {
  id: string;
  room_code: string;
  block_id: string;
};

type Block = {
  id: string;
  code: string;
  name: string;
};

type Student = {
  id: string;
  gender: "male" | "female" | null;
  eligible: boolean;
  access_code_used: boolean;
  is_active: boolean;
};

type Allocation = {
  id: string;
  student_id: string;
  bed_id: string;
  status: "active" | "cancelled" | "transferred";
};

export default async function AdminDashboardPage() {
  const supabase = await createClient();

  const [
    studentsResult,
    bedsResult,
    roomsResult,
    blocksResult,
    allocationsResult,
  ] = await Promise.all([
    supabase
      .from("students")
      .select(
        "id,gender,eligible,access_code_used,is_active"
      ),

    supabase
      .from("beds")
      .select("id,status,room_id"),

    supabase
      .from("rooms")
      .select("id,room_code,block_id"),

    supabase
      .from("blocks")
      .select("id,code,name")
      .order("code"),

    supabase
      .from("allocations")
      .select("id,student_id,bed_id,status"),
  ]);

  if (studentsResult.error) {
    throw new Error(
      `Failed to load students: ${studentsResult.error.message}`
    );
  }

  if (bedsResult.error) {
    throw new Error(
      `Failed to load beds: ${bedsResult.error.message}`
    );
  }

  if (roomsResult.error) {
    throw new Error(
      `Failed to load rooms: ${roomsResult.error.message}`
    );
  }

  if (blocksResult.error) {
    throw new Error(
      `Failed to load blocks: ${blocksResult.error.message}`
    );
  }

  if (allocationsResult.error) {
    throw new Error(
      `Failed to load allocations: ${allocationsResult.error.message}`
    );
  }

  const students =
    (studentsResult.data ?? []) as Student[];

  const beds =
    (bedsResult.data ?? []) as Bed[];

  const rooms =
    (roomsResult.data ?? []) as Room[];

  const blocks =
    (blocksResult.data ?? []) as Block[];

  const allocations =
    (allocationsResult.data ?? []) as Allocation[];

  /*
   * =========================================================
   * STUDENT METRICS
   * =========================================================
   */

  const activeEligibleStudents =
    students.filter(
      (student) =>
        student.is_active &&
        student.eligible
    );

  const totalStudents =
    activeEligibleStudents.length;

  const activatedStudents =
    activeEligibleStudents.filter(
      (student) => student.access_code_used
    ).length;

  const unactivatedStudents =
    totalStudents - activatedStudents;

  const genderRecorded =
    activeEligibleStudents.filter(
      (student) => student.gender !== null
    ).length;

  const missingGender =
    totalStudents - genderRecorded;

  const maleStudents =
    activeEligibleStudents.filter(
      (student) => student.gender === "male"
    ).length;

  const femaleStudents =
    activeEligibleStudents.filter(
      (student) => student.gender === "female"
    ).length;

  /*
   * =========================================================
   * BED METRICS
   * =========================================================
   */

  const totalBeds = beds.length;

  const occupiedBeds =
    beds.filter(
      (bed) => bed.status === "occupied"
    ).length;

  const availableBeds =
    beds.filter(
      (bed) => bed.status === "available"
    ).length;

  const unavailableBeds =
    totalBeds -
    occupiedBeds -
    availableBeds;

  /*
   * =========================================================
   * ALLOCATION METRICS
   * =========================================================
   */

  const activeAllocations =
    allocations.filter(
      (allocation) =>
        allocation.status === "active"
    );

  const activeAllocationCount =
    activeAllocations.length;

  const allocatedStudentIds =
    new Set(
      activeAllocations.map(
        (allocation) =>
          allocation.student_id
      )
    );

  const allocatedEligibleStudents =
    activeEligibleStudents.filter(
      (student) =>
        allocatedStudentIds.has(student.id)
    ).length;

  const unallocatedEligibleStudents =
    totalStudents -
    allocatedEligibleStudents;

  const allocationRate =
    totalStudents > 0
      ? Math.round(
          (allocatedEligibleStudents /
            totalStudents) *
            100
        )
      : 0;

  const occupancy =
    totalBeds > 0
      ? Math.round(
          (occupiedBeds / totalBeds) *
            100
        )
      : 0;

  const activationRate =
    totalStudents > 0
      ? Math.round(
          (activatedStudents /
            totalStudents) *
            100
        )
      : 0;

  const genderCompletionRate =
    totalStudents > 0
      ? Math.round(
          (genderRecorded /
            totalStudents) *
            100
        )
      : 0;

  /*
   * =========================================================
   * BLOCK METRICS
   * =========================================================
   */

  const blockStats = blocks.map(
    (block) => {
      const blockRooms =
        rooms.filter(
          (room) =>
            room.block_id === block.id
        );

      const roomIds = new Set(
        blockRooms.map(
          (room) => room.id
        )
      );

      const blockBeds =
        beds.filter((bed) =>
          roomIds.has(bed.room_id)
        );

      const occupied =
        blockBeds.filter(
          (bed) =>
            bed.status === "occupied"
        ).length;

      const available =
        blockBeds.filter(
          (bed) =>
            bed.status === "available"
        ).length;

      const unavailable =
        blockBeds.length -
        occupied -
        available;

      return {
        ...block,
        rooms: blockRooms.length,
        beds: blockBeds.length,
        occupied,
        available,
        unavailable,
        occupancy:
          blockBeds.length > 0
            ? Math.round(
                (occupied /
                  blockBeds.length) *
                  100
              )
            : 0,
      };
    }
  );

  /*
   * =========================================================
   * INTEGRITY CHECKS
   * =========================================================
   */

  const occupiedWithoutAllocation =
    beds.filter(
      (bed) =>
        bed.status === "occupied" &&
        !activeAllocations.some(
          (allocation) =>
            allocation.bed_id === bed.id
        )
    ).length;

  const allocationsOnNonOccupiedBeds =
    activeAllocations.filter(
      (allocation) => {
        const bed = beds.find(
          (item) =>
            item.id === allocation.bed_id
        );

        return (
          !bed ||
          bed.status !== "occupied"
        );
      }
    ).length;

  const studentsWithMultipleActiveAllocations =
    activeEligibleStudents.filter(
      (student) => {
        const count =
          activeAllocations.filter(
            (allocation) =>
              allocation.student_id ===
              student.id
          ).length;

        return count > 1;
      }
    ).length;

  const integrityIssues =
    occupiedWithoutAllocation +
    allocationsOnNonOccupiedBeds +
    studentsWithMultipleActiveAllocations;

  return (
    <div className="space-y-8">
      {/* =====================================================
          HERO
          ===================================================== */}

      <section className="relative overflow-hidden rounded-[2rem] bg-[#173f35] px-6 py-8 text-white shadow-[0_20px_60px_rgba(23,63,53,0.18)] sm:px-8 lg:px-10 lg:py-10">
        <div className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full border border-[#c8a951]/20" />
        <div className="pointer-events-none absolute bottom-[-90px] left-[42%] h-56 w-56 rounded-full bg-white/[0.025]" />

        <div className="relative grid gap-8 lg:grid-cols-[1fr_360px] lg:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white/75">
              <LayoutDashboard className="h-3.5 w-3.5" />
              Accommodation operations
            </div>

            <h1 className="mt-5 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
              Asogli Hall
              <span className="block text-[#c8a951]">
                command centre.
              </span>
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-6 text-white/65">
              Monitor student readiness, accommodation capacity,
              allocation progress and residential integrity from one
              operational dashboard.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/admin/allocations"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-[#173f35] transition hover:bg-[#f8f2df]"
              >
                <BedDouble className="h-4 w-4" />
                Allocate students
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/admin/rooms"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                <Building2 className="h-4 w-4" />
                View accommodation
              </Link>
            </div>
          </div>

          {/* Hero visual */}
          <div className="hidden lg:block">
            <div className="relative mx-auto h-56 w-full max-w-[330px]">
              <div className="absolute inset-x-8 bottom-0 h-32 rounded-[2rem] border border-white/10 bg-white/[0.045]" />

              <div className="absolute left-12 top-8 h-32 w-24 rounded-t-[1.5rem] border border-white/10 bg-white/[0.06]">
                <div className="mx-auto mt-5 h-4 w-12 rounded-full bg-[#c8a951]/70" />
                <div className="mx-auto mt-4 grid w-14 grid-cols-2 gap-2">
                  <span className="h-8 rounded bg-white/10" />
                  <span className="h-8 rounded bg-white/10" />
                  <span className="h-8 rounded bg-white/10" />
                  <span className="h-8 rounded bg-white/10" />
                </div>
              </div>

              <div className="absolute right-12 top-3 h-40 w-24 rounded-t-[1.5rem] border border-[#c8a951]/20 bg-[#c8a951]/[0.07]">
                <div className="mx-auto mt-5 h-4 w-12 rounded-full bg-[#c8a951]/60" />
                <div className="mx-auto mt-4 grid w-14 grid-cols-2 gap-2">
                  <span className="h-8 rounded bg-white/10" />
                  <span className="h-8 rounded bg-white/10" />
                  <span className="h-8 rounded bg-white/10" />
                  <span className="h-8 rounded bg-white/10" />
                </div>
              </div>

              <div className="absolute bottom-5 left-1/2 grid h-12 w-12 -translate-x-1/2 place-items-center rounded-2xl border border-white/15 bg-white/10 shadow-xl backdrop-blur">
                <BedDouble className="h-5 w-5 text-[#c8a951]" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================
          PRIMARY METRICS
          ===================================================== */}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Eligible students"
          value={totalStudents}
          subtitle="Active and eligible"
          icon={<GraduationCap className="h-5 w-5" />}
          href="/admin/students"
        />

        <MetricCard
          title="Allocated students"
          value={allocatedEligibleStudents}
          subtitle={`${allocationRate}% allocation coverage`}
          icon={<UserCheck className="h-5 w-5" />}
          href="/admin/allocations"
        />

        <MetricCard
          title="Unallocated students"
          value={unallocatedEligibleStudents}
          subtitle={
            unallocatedEligibleStudents > 0
              ? "Requires accommodation"
              : "Allocation complete"
          }
          icon={<Users className="h-5 w-5" />}
          href="/admin/allocations"
          warning={unallocatedEligibleStudents > 0}
        />

        <MetricCard
          title="Available beds"
          value={availableBeds}
          subtitle={`${occupancy}% overall occupancy`}
          icon={<BedDouble className="h-5 w-5" />}
          href="/admin/rooms"
        />
      </section>

      {/* =====================================================
          OPERATIONAL SNAPSHOT
          ===================================================== */}

      <section className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_10px_35px_rgba(16,24,40,0.04)] lg:p-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#173f35]/10 text-[#173f35]">
                  <Activity className="h-4 w-4" />
                </div>

                <div>
                  <h2 className="font-bold text-slate-900">
                    Operational snapshot
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Live progress across the accommodation workflow
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
              {activeAllocationCount} active allocations
            </div>
          </div>

          <div className="mt-7 grid gap-5 md:grid-cols-3">
            <ProgressMetric
              label="Allocation"
              percentage={allocationRate}
              value={`${allocatedEligibleStudents} / ${totalStudents}`}
              icon={<UserCheck className="h-4 w-4" />}
            />

            <ProgressMetric
              label="Bed occupancy"
              percentage={occupancy}
              value={`${occupiedBeds} / ${totalBeds}`}
              icon={<BedDouble className="h-4 w-4" />}
            />

            <ProgressMetric
              label="Activation"
              percentage={activationRate}
              value={`${activatedStudents} / ${totalStudents}`}
              icon={<ShieldCheck className="h-4 w-4" />}
            />
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_10px_35px_rgba(16,24,40,0.04)] lg:p-7">
          <div className="flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#f8f2df] text-[#173f35]">
              <DoorOpen className="h-4 w-4" />
            </div>

            <div>
              <h2 className="font-bold text-slate-900">
                Capacity
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Residential inventory
              </p>
            </div>
          </div>

          <div className="mt-7 flex items-end justify-between">
            <div>
              <div className="text-4xl font-bold tracking-tight text-slate-900">
                {totalBeds}
              </div>

              <div className="mt-1 text-xs text-slate-500">
                total beds
              </div>
            </div>

            <div className="text-right">
              <div className="text-2xl font-bold text-emerald-600">
                {availableBeds}
              </div>

              <div className="mt-1 text-xs text-slate-500">
                available
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-2">
            <CapacityPill
              label="Occupied"
              value={occupiedBeds}
              className="bg-[#173f35] text-white"
            />

            <CapacityPill
              label="Available"
              value={availableBeds}
              className="bg-emerald-50 text-emerald-700"
            />

            <CapacityPill
              label="Unavailable"
              value={unavailableBeds}
              className="bg-slate-100 text-slate-600"
            />
          </div>
        </div>
      </section>

      {/* =====================================================
          READINESS
          ===================================================== */}

      <section className="grid gap-6 lg:grid-cols-2">
        <ReadinessCard
          title="Student readiness"
          description="How prepared the eligible student population is for allocation."
          items={[
            {
              label: "Activated",
              value: activatedStudents,
            },
            {
              label: "Not activated",
              value: unactivatedStudents,
              warning: unactivatedStudents > 0,
            },
            {
              label: "Gender recorded",
              value: genderRecorded,
            },
            {
              label: "Gender missing",
              value: missingGender,
              warning: missingGender > 0,
            },
            {
              label: "Male",
              value: maleStudents,
            },
            {
              label: "Female",
              value: femaleStudents,
            },
          ]}
          footer={
            <div className="flex items-center justify-between">
              <span>Gender data completion</span>
              <strong>{genderCompletionRate}%</strong>
            </div>
          }
        />

        <ReadinessCard
          title="Allocation readiness"
          description="The current demand against available accommodation."
          items={[
            {
              label: "Eligible students",
              value: totalStudents,
            },
            {
              label: "Allocated",
              value: allocatedEligibleStudents,
            },
            {
              label: "Unallocated",
              value: unallocatedEligibleStudents,
              warning: unallocatedEligibleStudents > 0,
            },
            {
              label: "Available beds",
              value: availableBeds,
            },
            {
              label: "Male students",
              value: maleStudents,
            },
            {
              label: "Female students",
              value: femaleStudents,
            },
          ]}
          footer={
            <div className="flex items-center justify-between">
              <span>Overall allocation coverage</span>
              <strong>{allocationRate}%</strong>
            </div>
          }
        />
      </section>

      {/* =====================================================
          INTEGRITY
          ===================================================== */}

      <section
        className={[
          "overflow-hidden rounded-3xl border shadow-sm",
          integrityIssues > 0
            ? "border-red-200 bg-red-50"
            : "border-emerald-200 bg-emerald-50",
        ].join(" ")}
      >
        <div className="p-6 lg:p-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div
                className={[
                  "grid h-11 w-11 shrink-0 place-items-center rounded-2xl",
                  integrityIssues > 0
                    ? "bg-red-100 text-red-600"
                    : "bg-emerald-100 text-emerald-700",
                ].join(" ")}
              >
                {integrityIssues > 0 ? (
                  <CircleAlert className="h-5 w-5" />
                ) : (
                  <CheckCircle2 className="h-5 w-5" />
                )}
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-500">
                  System integrity
                </div>

                <h2 className="mt-1 font-bold text-slate-900">
                  Allocation consistency
                </h2>

                <p className="mt-1 max-w-2xl text-sm leading-5 text-slate-600">
                  Independent checks compare bed state against active
                  allocation records.
                </p>
              </div>
            </div>

            <div
              className={[
                "rounded-full px-4 py-2 text-xs font-bold",
                integrityIssues > 0
                  ? "bg-red-100 text-red-700"
                  : "bg-emerald-100 text-emerald-700",
              ].join(" ")}
            >
              {integrityIssues === 0
                ? "System healthy"
                : `${integrityIssues} issue${
                    integrityIssues === 1 ? "" : "s"
                  } detected`}
            </div>
          </div>

          {integrityIssues > 0 && (
            <div className="mt-6 grid gap-3 md:grid-cols-3">
              <IntegrityItem
                label="Occupied beds without allocation"
                value={occupiedWithoutAllocation}
              />

              <IntegrityItem
                label="Allocations on non-occupied beds"
                value={allocationsOnNonOccupiedBeds}
              />

              <IntegrityItem
                label="Students with multiple allocations"
                value={studentsWithMultipleActiveAllocations}
              />
            </div>
          )}

          {integrityIssues === 0 && (
            <div className="mt-5 rounded-2xl border border-emerald-200/70 bg-white/60 px-4 py-3 text-xs font-medium text-emerald-700">
              Bed occupancy and active allocation records are currently
              consistent.
            </div>
          )}
        </div>
      </section>

      {/* =====================================================
          BLOCK OVERVIEW
          ===================================================== */}

      <section>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#173f35]">
              Residential inventory
            </div>

            <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
              Block overview
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Capacity and occupancy across the four Asogli Hall blocks.
            </p>
          </div>

          <Link
            href="/admin/rooms"
            className="inline-flex items-center gap-2 text-sm font-bold text-[#173f35] transition hover:gap-3"
          >
            Manage rooms
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {blockStats.map((block) => (
            <BlockCard
              key={block.id}
              code={block.code}
              name={block.name}
              rooms={block.rooms}
              beds={block.beds}
              occupied={block.occupied}
              available={block.available}
              unavailable={block.unavailable}
              occupancy={block.occupancy}
            />
          ))}
        </div>
      </section>

      {/* =====================================================
          ADMINISTRATION
          ===================================================== */}

      <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_10px_35px_rgba(16,24,40,0.04)] lg:p-7">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#173f35]">
            Administration
          </div>

          <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
            Manage the hall
          </h2>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <AdminLink
            href="/admin/students"
            icon={<GraduationCap className="h-5 w-5" />}
            title="Students"
            description="View and manage student records"
          />

          <AdminLink
            href="/admin/rooms"
            icon={<Building2 className="h-5 w-5" />}
            title="Rooms & beds"
            description="Manage residential inventory"
          />

          <AdminLink
            href="/admin/allocations"
            icon={<BedDouble className="h-5 w-5" />}
            title="Allocations"
            description="Assign, transfer or cancel beds"
          />

          <AdminLink
            href="/admin/reports"
            icon={<Activity className="h-5 w-5" />}
            title="Reports"
            description="Review operational records"
          />
        </div>
      </section>
    </div>
  );
}

/* ============================================================
   COMPONENTS
   ============================================================ */

function MetricCard({
  title,
  value,
  subtitle,
  icon,
  href,
  warning = false,
}: {
  title: string;
  value: number;
  subtitle: string;
  icon: React.ReactNode;
  href: string;
  warning?: boolean;
}) {
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_25px_rgba(16,24,40,0.035)] transition duration-200 hover:-translate-y-0.5 hover:border-[#173f35]/20 hover:shadow-[0_14px_35px_rgba(16,24,40,0.08)]"
    >
      <div className="flex items-start justify-between">
        <div
          className={[
            "grid h-10 w-10 place-items-center rounded-xl",
            warning
              ? "bg-amber-50 text-amber-600"
              : "bg-[#173f35]/10 text-[#173f35]",
          ].join(" ")}
        >
          {icon}
        </div>

        <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-1 group-hover:text-[#173f35]" />
      </div>

      <div className="mt-6">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          {title}
        </div>

        <div className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
          {value}
        </div>

        <div
          className={[
            "mt-2 text-xs",
            warning
              ? "font-semibold text-amber-600"
              : "text-slate-500",
          ].join(" ")}
        >
          {subtitle}
        </div>
      </div>
    </Link>
  );
}

function ProgressMetric({
  label,
  percentage,
  value,
  icon,
}: {
  label: string;
  percentage: number;
  value: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-[#173f35]">
            {icon}
          </span>

          <span className="text-xs font-bold text-slate-700">
            {label}
          </span>
        </div>

        <span className="text-sm font-bold text-slate-900">
          {percentage}%
        </span>
      </div>

      <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-[#173f35] transition-all"
          style={{
            width: `${percentage}%`,
          }}
        />
      </div>

      <div className="mt-2 text-[11px] text-slate-400">
        {value}
      </div>
    </div>
  );
}

function CapacityPill({
  label,
  value,
  className,
}: {
  label: string;
  value: number;
  className: string;
}) {
  return (
    <div
      className={`rounded-xl px-3 py-3 ${className}`}
    >
      <div className="text-[10px] font-semibold opacity-70">
        {label}
      </div>

      <div className="mt-1 text-lg font-bold">
        {value}
      </div>
    </div>
  );
}

function ReadinessCard({
  title,
  description,
  items,
  footer,
}: {
  title: string;
  description: string;
  items: {
    label: string;
    value: number;
    warning?: boolean;
  }[];
  footer: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_10px_35px_rgba(16,24,40,0.04)] lg:p-7">
      <h2 className="font-bold text-slate-900">
        {title}
      </h2>

      <p className="mt-1 text-sm leading-5 text-slate-500">
        {description}
      </p>

      <div className="mt-6 space-y-1">
        {items.map((item) => (
          <div
            key={item.label}
            className="flex items-center justify-between rounded-xl px-3 py-3 transition hover:bg-slate-50"
          >
            <span className="text-sm text-slate-600">
              {item.label}
            </span>

            <span
              className={[
                "text-sm font-bold",
                item.warning
                  ? "text-amber-600"
                  : "text-slate-900",
              ].join(" ")}
            >
              {item.value}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4 text-sm text-slate-500">
        {footer}
      </div>
    </div>
  );
}

function IntegrityItem({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-2xl border border-red-200 bg-white/70 p-4">
      <div className="text-xs leading-5 text-slate-500">
        {label}
      </div>

      <div className="mt-2 text-2xl font-bold text-red-700">
        {value}
      </div>
    </div>
  );
}

function BlockCard({
  code,
  name,
  rooms,
  beds,
  occupied,
  available,
  unavailable,
  occupancy,
}: {
  code: string;
  name: string;
  rooms: number;
  beds: number;
  occupied: number;
  available: number;
  unavailable: number;
  occupancy: number;
}) {
  return (
    <div className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_25px_rgba(16,24,40,0.035)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_35px_rgba(16,24,40,0.07)]">
      <div className="relative h-2 bg-[#173f35]">
        <div
          className="absolute inset-y-0 left-0 bg-[#c8a951]"
          style={{
            width: `${occupancy}%`,
          }}
        />
      </div>

      <div className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#173f35]">
              {code}
            </div>

            <div className="mt-1 text-lg font-bold text-slate-900">
              {name}
            </div>
          </div>

          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#173f35]/10 text-[#173f35]">
            <Building2 className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <MiniStat
            label="Rooms"
            value={rooms}
          />

          <MiniStat
            label="Beds"
            value={beds}
          />

          <MiniStat
            label="Occupied"
            value={occupied}
          />

          <MiniStat
            label="Available"
            value={available}
          />
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Occupancy
            </span>

            <span className="font-bold text-slate-800">
              {occupancy}%
            </span>
          </div>

          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-[#173f35]"
              style={{
                width: `${occupancy}%`,
              }}
            />
          </div>

          {unavailable > 0 && (
            <div className="mt-2 text-[10px] text-slate-400">
              {unavailable} unavailable
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MiniStat({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </div>

      <div className="mt-1 text-lg font-bold text-slate-800">
        {value}
      </div>
    </div>
  );
}

function AdminLink({
  href,
  icon,
  title,
  description,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 transition duration-200 hover:-translate-y-0.5 hover:border-[#173f35]/20 hover:bg-slate-50"
    >
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#173f35]/10 text-[#173f35] transition group-hover:bg-[#173f35] group-hover:text-white">
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <div className="text-sm font-bold text-slate-900">
          {title}
        </div>

        <div className="mt-1 text-xs leading-5 text-slate-500">
          {description}
        </div>
      </div>

      <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-1 group-hover:text-[#173f35]" />
    </Link>
  );
}