import Link from "next/link";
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

  const activeEligibleStudents = students.filter(
    (student) =>
      student.is_active &&
      student.eligible
  );

  const totalStudents = activeEligibleStudents.length;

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

  const occupiedBeds = beds.filter(
    (bed) => bed.status === "occupied"
  ).length;

  const availableBeds = beds.filter(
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

      return {
        ...block,
        rooms: blockRooms.length,
        beds: blockBeds.length,
        occupied,
        available,
        unavailable:
          blockBeds.length -
          occupied -
          available,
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
      {/* HEADER */}

      <section>
        <h1 className="text-2xl font-bold tracking-tight">
          Dashboard
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Real-time overview of Asogli Hall
          residential operations.
        </p>
      </section>

      {/* PRIMARY METRICS */}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          title="Eligible students"
          value={totalStudents}
        />

        <Stat
          title="Allocated students"
          value={allocatedEligibleStudents}
        />

        <Stat
          title="Unallocated students"
          value={unallocatedEligibleStudents}
        />

        <Stat
          title="Active allocations"
          value={activeAllocationCount}
        />
      </section>

      {/* CAPACITY METRICS */}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          title="Total beds"
          value={totalBeds}
        />

        <Stat
          title="Occupied beds"
          value={occupiedBeds}
        />

        <Stat
          title="Available beds"
          value={availableBeds}
        />

        <Stat
          title="Unavailable beds"
          value={unavailableBeds}
        />
      </section>

      {/* OPERATIONAL RATES */}

      <section className="grid gap-6 lg:grid-cols-3">
        <ProgressCard
          title="Allocation"
          percentage={allocationRate}
          description={`${allocatedEligibleStudents} / ${totalStudents} eligible students`}
        />

        <ProgressCard
          title="Bed occupancy"
          percentage={occupancy}
          description={`${occupiedBeds} / ${totalBeds} beds occupied`}
        />

        <ProgressCard
          title="Activation"
          percentage={activationRate}
          description={`${activatedStudents} / ${totalStudents} students activated`}
        />
      </section>

      {/* DATA COMPLETENESS */}

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border bg-white p-6">
          <h2 className="font-bold">
            Student readiness
          </h2>

          <div className="mt-5 space-y-4">
            <MetricRow
              label="Activated"
              value={activatedStudents}
            />

            <MetricRow
              label="Not activated"
              value={unactivatedStudents}
            />

            <MetricRow
              label="Gender recorded"
              value={genderRecorded}
            />

            <MetricRow
              label="Gender missing"
              value={missingGender}
              warning={missingGender > 0}
            />

            <MetricRow
              label="Male"
              value={maleStudents}
            />

            <MetricRow
              label="Female"
              value={femaleStudents}
            />
          </div>

          <div className="mt-5 border-t pt-4 text-sm text-slate-500">
            Gender data completion:{" "}
            <span className="font-semibold text-slate-900">
              {genderCompletionRate}%
            </span>
          </div>
        </div>

        <div className="rounded-2xl border bg-white p-6">
          <h2 className="font-bold">
            Allocation readiness
          </h2>

          <div className="mt-5 space-y-4">
            <MetricRow
              label="Eligible students"
              value={totalStudents}
            />

            <MetricRow
              label="Allocated"
              value={allocatedEligibleStudents}
            />

            <MetricRow
              label="Unallocated"
              value={unallocatedEligibleStudents}
              warning={
                unallocatedEligibleStudents > 0
              }
            />

            <MetricRow
              label="Available beds"
              value={availableBeds}
            />

            <MetricRow
              label="Male students"
              value={maleStudents}
            />

            <MetricRow
              label="Female students"
              value={femaleStudents}
            />
          </div>
        </div>
      </section>

      {/* INTEGRITY */}

      <section
        className={`rounded-2xl border p-6 ${
          integrityIssues > 0
            ? "border-red-200 bg-red-50"
            : "border-green-200 bg-green-50"
        }`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-bold">
              Allocation integrity
            </h2>

            <p className="mt-1 text-sm">
              Independent consistency checks between
              beds and allocations.
            </p>
          </div>

          <div
            className={`text-lg font-bold ${
              integrityIssues > 0
                ? "text-red-700"
                : "text-green-700"
            }`}
          >
            {integrityIssues === 0
              ? "No issues detected"
              : `${integrityIssues} issue(s) detected`}
          </div>
        </div>

        {integrityIssues > 0 && (
          <div className="mt-5 grid gap-3 text-sm">
            <MetricRow
              label="Occupied beds without active allocation"
              value={occupiedWithoutAllocation}
              warning
            />

            <MetricRow
              label="Active allocations on non-occupied beds"
              value={allocationsOnNonOccupiedBeds}
              warning
            />

            <MetricRow
              label="Students with multiple active allocations"
              value={
                studentsWithMultipleActiveAllocations
              }
              warning
            />
          </div>
        )}
      </section>

      {/* BLOCK OVERVIEW */}

      <section className="rounded-2xl border bg-white p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-bold">
              Block overview
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Current residential capacity by block.
            </p>
          </div>

          <Link
            href="/admin/rooms"
            className="text-sm font-semibold underline"
          >
            Manage rooms
          </Link>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {blockStats.map((block) => (
            <div
              key={block.id}
              className="rounded-xl border p-5"
            >
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {block.code}
              </div>

              <div className="mt-2 font-bold">
                {block.name}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <SmallStat
                  label="Rooms"
                  value={block.rooms}
                />

                <SmallStat
                  label="Beds"
                  value={block.beds}
                />

                <SmallStat
                  label="Occupied"
                  value={block.occupied}
                />

                <SmallStat
                  label="Available"
                  value={block.available}
                />
              </div>

              <div className="mt-4">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">
                    Occupancy
                  </span>

                  <span className="font-semibold">
                    {block.occupancy}%
                  </span>
                </div>

                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-slate-900"
                    style={{
                      width: `${block.occupancy}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* QUICK ACTIONS */}

      <section>
        <h2 className="mb-4 text-lg font-bold">
          Administration
        </h2>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <AdminLink
            href="/admin/students"
            label="Manage students"
          />

          <AdminLink
            href="/admin/rooms"
            label="Manage rooms"
          />

          <AdminLink
            href="/admin/allocations"
            label="Manage allocations"
          />

          <AdminLink
            href="/admin/reports"
            label="View reports"
          />
        </div>
      </section>
    </div>
  );
}

function Stat({
  title,
  value,
}: {
  title: string;
  value: number;
}) {
  return (
    <div className="rounded-2xl border bg-white p-5">
      <div className="text-sm text-slate-500">
        {title}
      </div>

      <div className="mt-2 text-3xl font-bold">
        {value}
      </div>
    </div>
  );
}

function ProgressCard({
  title,
  percentage,
  description,
}: {
  title: string;
  percentage: number;
  description: string;
}) {
  return (
    <div className="rounded-2xl border bg-white p-6">
      <h3 className="font-bold">{title}</h3>

      <div className="mt-5 flex items-end gap-3">
        <span className="text-4xl font-bold">
          {percentage}%
        </span>
      </div>

      <div className="mt-4 h-3 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-slate-900"
          style={{
            width: `${percentage}%`,
          }}
        />
      </div>

      <p className="mt-3 text-sm text-slate-500">
        {description}
      </p>
    </div>
  );
}

function MetricRow({
  label,
  value,
  warning = false,
}: {
  label: string;
  value: number;
  warning?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-sm text-slate-600">
        {label}
      </span>

      <span
        className={`font-bold ${
          warning ? "text-amber-600" : ""
        }`}
      >
        {value}
      </span>
    </div>
  );
}

function SmallStat({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-lg bg-slate-50 p-3">
      <div className="text-xs text-slate-500">
        {label}
      </div>

      <div className="mt-1 font-bold">
        {value}
      </div>
    </div>
  );
}

function AdminLink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="rounded-xl border bg-white p-5 text-sm font-semibold hover:bg-slate-50"
    >
      {label}
    </Link>
  );
}