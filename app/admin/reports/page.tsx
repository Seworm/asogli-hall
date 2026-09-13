import { createClient } from "@/lib/supabase/server";
import ReportActions from "./ReportActions";

type Student = {
  id: string;
  student_id: string;
  student_name: string;
  level: number;
  programme: string;
  gender: "male" | "female" | null;
  eligible: boolean;
  access_code_used: boolean;
  is_active: boolean;
};

type Allocation = {
  allocation_id: string;
  student_id: string;
  student_number: string;
  student_name: string;
  gender: "male" | "female" | null;
  bed_id: string;
  bed_number: number;
  room_id: string;
  room_number: string;
  block_code: string;
  block_name: string;
  allocated_at: string;
  status: "active" | "cancelled" | "transferred";
};

type Block = {
  id: string;
  code: string;
  name: string;
};

type Room = {
  id: string;
  block_id: string;
  floor: string;
  room_number: string;
  room_code: string;
  capacity: number;
  gender_rule: "any" | "male_only" | "female_only";
  status: "active" | "reserved" | "maintenance" | "inactive";
};

type Bed = {
  id: string;
  room_id: string;
  bed_number: number;
  bed_code: string;
  status: "available" | "occupied" | "maintenance" | "inactive";
};

const BLOCK_ORDER = ["DOME", "AHOE", "HLIHA", "BANKOE"];

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(date));
}

function blockSort(a: Block, b: Block) {
  const aIndex = BLOCK_ORDER.indexOf(a.code);
  const bIndex = BLOCK_ORDER.indexOf(b.code);

  return (
    (aIndex === -1 ? 999 : aIndex) -
    (bIndex === -1 ? 999 : bIndex)
  );
}

function percentage(value: number, total: number) {
  if (total <= 0) return 0;
  return Math.round((value / total) * 100);
}

function formatGender(gender: "male" | "female" | null) {
  if (!gender) return "Not recorded";
  return gender === "male" ? "Male" : "Female";
}

function statusLabel(status: Bed["status"]) {
  switch (status) {
    case "available":
      return "Available";
    case "occupied":
      return "Occupied";
    case "maintenance":
      return "Maintenance";
    case "inactive":
      return "Inactive";
    default:
      return status;
  }
}

export default async function AdminReportsPage() {
  const supabase = await createClient();

  const [
    studentsResult,
    allocationsResult,
    blocksResult,
    roomsResult,
    bedsResult,
  ] = await Promise.all([
    supabase
      .from("students")
      .select(
        "id,student_id,student_name,level,programme,gender,eligible,access_code_used,is_active"
      )
      .order("student_id"),

    supabase.rpc("admin_allocations"),

    supabase
      .from("blocks")
      .select("id,code,name")
      .order("code"),

    supabase
      .from("rooms")
      .select(
        "id,block_id,floor,room_number,room_code,capacity,gender_rule,status"
      )
      .order("room_code"),

    supabase
      .from("beds")
      .select("id,room_id,bed_number,bed_code,status")
      .order("bed_code"),
  ]);

  if (studentsResult.error) {
    return <ErrorBox message={studentsResult.error.message} />;
  }

  if (allocationsResult.error) {
    return <ErrorBox message={allocationsResult.error.message} />;
  }

  if (blocksResult.error) {
    return <ErrorBox message={blocksResult.error.message} />;
  }

  if (roomsResult.error) {
    return <ErrorBox message={roomsResult.error.message} />;
  }

  if (bedsResult.error) {
    return <ErrorBox message={bedsResult.error.message} />;
  }

  const students = (studentsResult.data ?? []) as Student[];
  const allocations = (allocationsResult.data ??
    []) as Allocation[];
  const blocks = (blocksResult.data ?? []).sort(blockSort);
  const rooms = (roomsResult.data ?? []) as Room[];
  const beds = (bedsResult.data ?? []) as Bed[];

  /*
   * STUDENT METRICS
   */

  const eligibleStudents = students.filter(
    (student) => student.eligible && student.is_active
  );

  const activatedStudents = eligibleStudents.filter(
    (student) => student.access_code_used
  );

  const activeAllocations = allocations.filter(
    (allocation) => allocation.status === "active"
  );

  const allocatedStudentIds = new Set(
    activeAllocations.map(
      (allocation) => allocation.student_id
    )
  );

  const unallocatedStudents = eligibleStudents.filter(
    (student) => !allocatedStudentIds.has(student.id)
  );

  /*
   * BED METRICS
   */

  const occupiedBeds = beds.filter(
    (bed) => bed.status === "occupied"
  );

  const availableBeds = beds.filter(
    (bed) => bed.status === "available"
  );

  const maintenanceBeds = beds.filter(
    (bed) => bed.status === "maintenance"
  );

  const inactiveBeds = beds.filter(
    (bed) => bed.status === "inactive"
  );

  const unavailableBeds = [
    ...maintenanceBeds,
    ...inactiveBeds,
  ];

  /*
   * GENDER METRICS
   */

  const maleStudents = eligibleStudents.filter(
    (student) => student.gender === "male"
  );

  const femaleStudents = eligibleStudents.filter(
    (student) => student.gender === "female"
  );

  const unknownGenderStudents = eligibleStudents.filter(
    (student) => student.gender === null
  );

  /*
   * RATES
   */

  const occupancyRate = percentage(
    occupiedBeds.length,
    beds.length
  );

  const activationRate = percentage(
    activatedStudents.length,
    eligibleStudents.length
  );

  const allocationRate = percentage(
    activeAllocations.length,
    eligibleStudents.length
  );

  const genderCompletionRate = percentage(
    eligibleStudents.length - unknownGenderStudents.length,
    eligibleStudents.length
  );

  const generatedAt = new Date().toISOString();

  /*
   * REPORT EXPORT DATA
   */

  const reportData = {
    generatedAt,

    allocations: activeAllocations.map((allocation) => {
      const student = eligibleStudents.find(
        (item) => item.id === allocation.student_id
      );

      return {
        studentId: allocation.student_number,
        studentName: allocation.student_name,
        level: Number(student?.level ?? 0),
        programme: student?.programme ?? "",
        gender: allocation.gender ?? "Not recorded",
        block: allocation.block_code,
        room: allocation.room_number,
        bed: allocation.bed_number,
        allocatedAt: allocation.allocated_at,
      };
    }),

    unallocated: unallocatedStudents.map((student) => ({
      studentId: student.student_id,
      studentName: student.student_name,
      level: student.level,
      programme: student.programme,
      gender: student.gender ?? "Not recorded",
      activated: student.access_code_used
        ? "Activated"
        : "Not activated",
    })),
  };

  /*
   * BLOCK REPORT
   */

  const blockReports = blocks.map((block) => {
    const blockRooms = rooms.filter(
      (room) => room.block_id === block.id
    );

    const roomIds = new Set(
      blockRooms.map((room) => room.id)
    );

    const blockBeds = beds.filter((bed) =>
      roomIds.has(bed.room_id)
    );

    const occupied = blockBeds.filter(
      (bed) => bed.status === "occupied"
    ).length;

    const available = blockBeds.filter(
      (bed) => bed.status === "available"
    ).length;

    const maintenance = blockBeds.filter(
      (bed) => bed.status === "maintenance"
    ).length;

    const inactive = blockBeds.filter(
      (bed) => bed.status === "inactive"
    ).length;

    return {
      ...block,
      rooms: blockRooms,
      beds: blockBeds,
      occupied,
      available,
      maintenance,
      inactive,
      unavailable: maintenance + inactive,
      occupancyRate: percentage(
        occupied,
        blockBeds.length
      ),
    };
  });

  /*
   * ROOM METRICS
   */

  const activeRooms = rooms.filter(
    (room) => room.status === "active"
  );

  const reservedRooms = rooms.filter(
    (room) => room.status === "reserved"
  );

  const maintenanceRooms = rooms.filter(
    (room) => room.status === "maintenance"
  );

  const inactiveRooms = rooms.filter(
    (room) => room.status === "inactive"
  );

  return (
    <div
      id="admin-report"
      className="space-y-8"
    >
      {/* HEADER */}

      <section className="overflow-hidden rounded-3xl bg-[#173f35] text-white shadow-sm">
        <div className="relative p-6 sm:p-8 lg:p-10">
          <div className="absolute right-0 top-0 h-48 w-48 rounded-bl-full bg-[#c8a951]/10" />

          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#c8a951]">
                Administrative intelligence
              </div>

              <h2 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">
                Accommodation Reports
              </h2>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-white/70">
                A live operational overview of student activation,
                accommodation allocation, room capacity and bed
                inventory across Asogli Hall.
              </p>

              <p className="mt-4 text-xs text-white/50">
                Generated {formatDate(generatedAt)}
              </p>
            </div>

            <div className="shrink-0">
              <ReportActions data={reportData} />
            </div>
          </div>
        </div>
      </section>

      {/* EXECUTIVE SUMMARY */}

      <section>
        <div className="mb-4">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#c8a951]">
            Executive summary
          </p>

          <h3 className="mt-1 text-xl font-bold text-slate-950">
            Student allocation position
          </h3>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SummaryCard
            label="Eligible students"
            value={eligibleStudents.length}
            description="Active and eligible"
            icon="students"
          />

          <SummaryCard
            label="Activated"
            value={activatedStudents.length}
            description={`${activationRate}% activation rate`}
            icon="activation"
          />

          <SummaryCard
            label="Allocated"
            value={activeAllocations.length}
            description={`${allocationRate}% allocation rate`}
            icon="allocation"
          />

          <SummaryCard
            label="Unallocated"
            value={unallocatedStudents.length}
            description="Eligible students remaining"
            icon="pending"
          />
        </div>
      </section>

      {/* PERFORMANCE */}

      <section>
        <div className="mb-4">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#c8a951]">
            Operational performance
          </p>

          <h3 className="mt-1 text-xl font-bold text-slate-950">
            Allocation readiness
          </h3>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <PerformanceCard
            title="Activation"
            percentage={activationRate}
            numerator={activatedStudents.length}
            denominator={eligibleStudents.length}
            description="Eligible students who have activated their accounts."
          />

          <PerformanceCard
            title="Allocation"
            percentage={allocationRate}
            numerator={activeAllocations.length}
            denominator={eligibleStudents.length}
            description="Eligible students currently holding active allocations."
          />

          <PerformanceCard
            title="Bed occupancy"
            percentage={occupancyRate}
            numerator={occupiedBeds.length}
            denominator={beds.length}
            description="Physical beds currently marked as occupied."
          />
        </div>
      </section>

      {/* GENDER READINESS */}

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-6 sm:px-7">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#c8a951]">
                Student data quality
              </p>

              <h3 className="mt-1 text-lg font-bold text-slate-950">
                Gender readiness
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                Based only on recorded student information.
              </p>
            </div>

            <div className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
              {genderCompletionRate}% complete
            </div>
          </div>
        </div>

        <div className="grid gap-4 p-6 md:grid-cols-3">
          <DataMetric
            label="Male"
            value={maleStudents.length}
            percentage={percentage(
              maleStudents.length,
              eligibleStudents.length
            )}
          />

          <DataMetric
            label="Female"
            value={femaleStudents.length}
            percentage={percentage(
              femaleStudents.length,
              eligibleStudents.length
            )}
          />

          <DataMetric
            label="Not recorded"
            value={unknownGenderStudents.length}
            percentage={percentage(
              unknownGenderStudents.length,
              eligibleStudents.length
            )}
            warning={unknownGenderStudents.length > 0}
          />
        </div>

        {unknownGenderStudents.length > 0 && (
          <div className="border-t border-amber-200 bg-amber-50 px-6 py-5">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                !
              </div>

              <div>
                <p className="text-sm font-bold text-amber-900">
                  {unknownGenderStudents.length} student
                  {unknownGenderStudents.length === 1
                    ? ""
                    : "s"} without recorded gender
                </p>

                <p className="mt-1 text-sm leading-6 text-amber-800">
                  Do not infer gender from names. Students without
                  recorded gender cannot safely be allocated to
                  gender-restricted rooms.
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* BED INVENTORY */}

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-6 sm:px-7">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#c8a951]">
              Hall capacity
            </p>

            <h3 className="mt-1 text-lg font-bold text-slate-950">
              Bed inventory
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              Current physical bed status across the hall.
            </p>
          </div>
        </div>

        <div className="grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-4">
          <InventoryCard
            label="Available"
            value={availableBeds.length}
            status="available"
            total={beds.length}
          />

          <InventoryCard
            label="Occupied"
            value={occupiedBeds.length}
            status="occupied"
            total={beds.length}
          />

          <InventoryCard
            label="Maintenance"
            value={maintenanceBeds.length}
            status="maintenance"
            total={beds.length}
          />

          <InventoryCard
            label="Inactive"
            value={inactiveBeds.length}
            status="inactive"
            total={beds.length}
          />
        </div>

        <div className="border-t border-slate-100 px-6 py-5 sm:px-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-slate-900">
                Total physical beds
              </p>

              <p className="text-xs text-slate-500">
                Across {rooms.length} rooms
              </p>
            </div>

            <p className="text-2xl font-black text-slate-950">
              {beds.length}
            </p>
          </div>

          <div className="mt-4 h-3 overflow-hidden rounded-full bg-slate-100">
            <div className="flex h-full">
              <div
                className="h-full bg-[#173f35]"
                style={{
                  width: `${percentage(
                    occupiedBeds.length,
                    beds.length
                  )}%`,
                }}
              />

              <div
                className="h-full bg-[#c8a951]"
                style={{
                  width: `${percentage(
                    availableBeds.length,
                    beds.length
                  )}%`,
                }}
              />

              <div
                className="h-full bg-amber-400"
                style={{
                  width: `${percentage(
                    maintenanceBeds.length,
                    beds.length
                  )}%`,
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* BLOCK REPORT */}

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-6 sm:px-7">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#c8a951]">
            Hall distribution
          </p>

          <h3 className="mt-1 text-lg font-bold text-slate-950">
            Block occupancy
          </h3>

          <p className="mt-1 text-sm text-slate-500">
            Bed-level occupancy by Asogli Hall block.
          </p>
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
              <tr>
                <th className="px-6 py-4">Block</th>
                <th className="px-6 py-4">Rooms</th>
                <th className="px-6 py-4">Beds</th>
                <th className="px-6 py-4">Occupied</th>
                <th className="px-6 py-4">Available</th>
                <th className="px-6 py-4">Unavailable</th>
                <th className="px-6 py-4">Occupancy</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {blockReports.map((block) => (
                <tr
                  key={block.id}
                  className="transition hover:bg-slate-50/70"
                >
                  <td className="px-6 py-5">
                    <div>
                      <p className="font-black text-[#173f35]">
                        {block.code}
                      </p>

                      <p className="mt-0.5 text-xs text-slate-500">
                        {block.name}
                      </p>
                    </div>
                  </td>

                  <td className="px-6 py-5 font-semibold text-slate-700">
                    {block.rooms.length}
                  </td>

                  <td className="px-6 py-5 font-semibold text-slate-700">
                    {block.beds.length}
                  </td>

                  <td className="px-6 py-5 font-bold text-slate-900">
                    {block.occupied}
                  </td>

                  <td className="px-6 py-5 font-bold text-emerald-700">
                    {block.available}
                  </td>

                  <td className="px-6 py-5 text-slate-500">
                    {block.unavailable}
                  </td>

                  <td className="px-6 py-5">
                    <div className="flex min-w-[130px] items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-[#173f35]"
                          style={{
                            width: `${block.occupancyRate}%`,
                          }}
                        />
                      </div>

                      <span className="w-10 text-right text-xs font-black text-slate-700">
                        {block.occupancyRate}%
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile block cards */}

        <div className="space-y-3 p-4 md:hidden">
          {blockReports.map((block) => (
            <div
              key={block.id}
              className="rounded-2xl border border-slate-200 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-black text-[#173f35]">
                    {block.code}
                  </p>

                  <p className="text-xs text-slate-500">
                    {block.name}
                  </p>
                </div>

                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                  {block.occupancyRate}%
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                <MiniMetric
                  label="Beds"
                  value={block.beds.length}
                />

                <MiniMetric
                  label="Occupied"
                  value={block.occupied}
                />

                <MiniMetric
                  label="Available"
                  value={block.available}
                />
              </div>

              <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#173f35]"
                  style={{
                    width: `${block.occupancyRate}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ROOM INVENTORY */}

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-6 sm:px-7">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#c8a951]">
            Room inventory
          </p>

          <h3 className="mt-1 text-lg font-bold text-slate-950">
            Room status
          </h3>
        </div>

        <div className="grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-4">
          <DataMetric
            label="Active rooms"
            value={activeRooms.length}
            percentage={percentage(
              activeRooms.length,
              rooms.length
            )}
          />

          <DataMetric
            label="Reserved rooms"
            value={reservedRooms.length}
            percentage={percentage(
              reservedRooms.length,
              rooms.length
            )}
          />

          <DataMetric
            label="Maintenance"
            value={maintenanceRooms.length}
            percentage={percentage(
              maintenanceRooms.length,
              rooms.length
            )}
            warning={maintenanceRooms.length > 0}
          />

          <DataMetric
            label="Inactive"
            value={inactiveRooms.length}
            percentage={percentage(
              inactiveRooms.length,
              rooms.length
            )}
            warning={inactiveRooms.length > 0}
          />
        </div>
      </section>

      {/* ACTIVE ALLOCATION REGISTER */}

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-6 sm:px-7">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#c8a951]">
                Allocation register
              </p>

              <h3 className="mt-1 text-lg font-bold text-slate-950">
                Active allocations
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                Students currently holding active bed allocations.
              </p>
            </div>

            <span className="w-fit rounded-full bg-[#173f35]/10 px-3 py-1.5 text-xs font-bold text-[#173f35]">
              {activeAllocations.length} active
            </span>
          </div>
        </div>

        {activeAllocations.length === 0 ? (
          <EmptyState message="No active allocations have been recorded." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                <tr>
                  <th className="px-6 py-4">Student ID</th>
                  <th className="px-6 py-4">Name</th>
                  <th className="px-6 py-4">Gender</th>
                  <th className="px-6 py-4">Block</th>
                  <th className="px-6 py-4">Room</th>
                  <th className="px-6 py-4">Bed</th>
                  <th className="px-6 py-4">Allocated</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {activeAllocations.map((allocation) => (
                  <tr
                    key={allocation.allocation_id}
                    className="transition hover:bg-slate-50/70"
                  >
                    <td className="px-6 py-4 font-bold text-[#173f35]">
                      {allocation.student_number}
                    </td>

                    <td className="px-6 py-4 font-medium text-slate-800">
                      {allocation.student_name}
                    </td>

                    <td className="px-6 py-4">
                      <GenderBadge
                        gender={allocation.gender}
                      />
                    </td>

                    <td className="px-6 py-4">
                      <span className="font-bold">
                        {allocation.block_code}
                      </span>
                    </td>

                    <td className="px-6 py-4 font-semibold">
                      {allocation.room_number}
                    </td>

                    <td className="px-6 py-4">
                      <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-lg bg-slate-100 px-2 text-xs font-black">
                        {allocation.bed_number}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-xs text-slate-500">
                      {formatDate(
                        allocation.allocated_at
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* UNALLOCATED STUDENTS */}

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-6 sm:px-7">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#c8a951]">
                Outstanding allocation
              </p>

              <h3 className="mt-1 text-lg font-bold text-slate-950">
                Unallocated students
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                Eligible active students who currently have no
                active accommodation allocation.
              </p>
            </div>

            {unallocatedStudents.length > 0 && (
              <span className="w-fit rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700">
                {unallocatedStudents.length} pending
              </span>
            )}
          </div>
        </div>

        {unallocatedStudents.length === 0 ? (
          <div className="flex items-center gap-3 p-6 text-sm text-emerald-700">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 font-bold">
              ✓
            </div>

            <div>
              <p className="font-bold">
                Allocation coverage is complete
              </p>

              <p className="mt-0.5 text-xs text-emerald-600">
                All eligible active students currently have an
                active allocation.
              </p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                <tr>
                  <th className="px-6 py-4">Student ID</th>
                  <th className="px-6 py-4">Name</th>
                  <th className="px-6 py-4">Level</th>
                  <th className="px-6 py-4">Programme</th>
                  <th className="px-6 py-4">Gender</th>
                  <th className="px-6 py-4">Activation</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {unallocatedStudents.map((student) => (
                  <tr
                    key={student.id}
                    className="transition hover:bg-slate-50/70"
                  >
                    <td className="px-6 py-4 font-bold text-[#173f35]">
                      {student.student_id}
                    </td>

                    <td className="px-6 py-4 font-medium">
                      {student.student_name}
                    </td>

                    <td className="px-6 py-4">
                      {student.level}
                    </td>

                    <td className="px-6 py-4">
                      {student.programme}
                    </td>

                    <td className="px-6 py-4">
                      <GenderBadge
                        gender={student.gender}
                      />
                    </td>

                    <td className="px-6 py-4">
                      {student.access_code_used ? (
                        <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
                          Activated
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700">
                          Not activated
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* FOOTER NOTE */}

      <section className="rounded-3xl border border-slate-200 bg-slate-50 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#173f35] text-sm font-black text-[#c8a951]">
            i
          </div>

          <div>
            <p className="text-sm font-bold text-slate-900">
              Report interpretation
            </p>

            <p className="mt-1 text-xs leading-5 text-slate-500">
              Student allocation figures are based on active
              eligible students and active allocations. Bed
              occupancy is based on the current status recorded
              against each physical bed. Gender is never inferred
              from student names.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* SUMMARY CARD                                                               */
/* -------------------------------------------------------------------------- */

function SummaryCard({
  label,
  value,
  description,
  icon,
}: {
  label: string;
  value: number;
  description: string;
  icon: "students" | "activation" | "allocation" | "pending";
}) {
  const iconContent = {
    students: "S",
    activation: "✓",
    allocation: "⌂",
    pending: "!",
  }[icon];

  return (
    <div className="group rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#173f35] text-sm font-black text-[#c8a951]">
          {iconContent}
        </div>

        <span className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">
          Live
        </span>
      </div>

      <p className="mt-6 text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
        {label}
      </p>

      <p className="mt-1 text-3xl font-black tracking-tight text-slate-950">
        {value}
      </p>

      <p className="mt-1 text-xs text-slate-500">
        {description}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* PERFORMANCE CARD                                                           */
/* -------------------------------------------------------------------------- */

function PerformanceCard({
  title,
  percentage,
  numerator,
  denominator,
  description,
}: {
  title: string;
  percentage: number;
  numerator: number;
  denominator: number;
  description: string;
}) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-slate-900">
            {title}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            {numerator} of {denominator}
          </p>
        </div>

        <p className="text-3xl font-black text-[#173f35]">
          {percentage}%
        </p>
      </div>

      <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-[#173f35] transition-all"
          style={{
            width: `${Math.min(Math.max(percentage, 0), 100)}%`,
          }}
        />
      </div>

      <p className="mt-4 text-xs leading-5 text-slate-500">
        {description}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* DATA METRIC                                                                */
/* -------------------------------------------------------------------------- */

function DataMetric({
  label,
  value,
  percentage,
  warning = false,
}: {
  label: string;
  value: number;
  percentage: number;
  warning?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-5 ${
        warning
          ? "border-amber-200 bg-amber-50/50"
          : "border-slate-200 bg-slate-50/50"
      }`}
    >
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
        {label}
      </p>

      <div className="mt-2 flex items-end justify-between gap-3">
        <p className="text-3xl font-black text-slate-950">
          {value}
        </p>

        <p
          className={`text-xs font-bold ${
            warning
              ? "text-amber-700"
              : "text-[#173f35]"
          }`}
        >
          {percentage}%
        </p>
      </div>

      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white">
        <div
          className={`h-full rounded-full ${
            warning
              ? "bg-amber-400"
              : "bg-[#173f35]"
          }`}
          style={{
            width: `${Math.min(Math.max(percentage, 0), 100)}%`,
          }}
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* INVENTORY CARD                                                             */
/* -------------------------------------------------------------------------- */

function InventoryCard({
  label,
  value,
  status,
  total,
}: {
  label: string;
  value: number;
  status: Bed["status"];
  total: number;
}) {
  const rate = percentage(value, total);

  const styles = {
    available: {
      wrapper: "border-emerald-200 bg-emerald-50/40",
      value: "text-emerald-700",
      bar: "bg-emerald-600",
    },
    occupied: {
      wrapper: "border-[#173f35]/20 bg-[#173f35]/5",
      value: "text-[#173f35]",
      bar: "bg-[#173f35]",
    },
    maintenance: {
      wrapper: "border-amber-200 bg-amber-50/40",
      value: "text-amber-700",
      bar: "bg-amber-500",
    },
    inactive: {
      wrapper: "border-slate-200 bg-slate-50",
      value: "text-slate-600",
      bar: "bg-slate-500",
    },
  }[status];

  return (
    <div
      className={`rounded-2xl border p-5 ${styles.wrapper}`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
          {label}
        </p>

        <span className="text-xs font-bold text-slate-400">
          {rate}%
        </span>
      </div>

      <p
        className={`mt-2 text-3xl font-black ${styles.value}`}
      >
        {value}
      </p>

      <p className="mt-1 text-xs text-slate-500">
        {statusLabel(status)} beds
      </p>

      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white">
        <div
          className={`h-full rounded-full ${styles.bar}`}
          style={{
            width: `${Math.min(Math.max(rate, 0), 100)}%`,
          }}
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* GENDER BADGE                                                               */
/* -------------------------------------------------------------------------- */

function GenderBadge({
  gender,
}: {
  gender: "male" | "female" | null;
}) {
  if (!gender) {
    return (
      <span className="inline-flex rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700">
        Not recorded
      </span>
    );
  }

  return (
    <span className="inline-flex rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold capitalize text-slate-700">
      {formatGender(gender)}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* MINI METRIC                                                                */
/* -------------------------------------------------------------------------- */

function MiniMetric({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
        {label}
      </p>

      <p className="mt-1 text-lg font-black text-slate-900">
        {value}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* EMPTY STATE                                                                */
/* -------------------------------------------------------------------------- */

function EmptyState({
  message,
}: {
  message: string;
}) {
  return (
    <div className="p-8 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        —
      </div>

      <p className="mt-4 text-sm font-semibold text-slate-600">
        {message}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* ERROR BOX                                                                  */
/* -------------------------------------------------------------------------- */

function ErrorBox({
  message,
}: {
  message: string;
}) {
  return (
    <div className="rounded-3xl border border-red-200 bg-red-50 p-6">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-red-600">
        Report error
      </p>

      <h3 className="mt-1 text-lg font-bold text-red-900">
        Failed to load administrative report
      </h3>

      <p className="mt-2 text-sm leading-6 text-red-700">
        {message}
      </p>
    </div>
  );
}