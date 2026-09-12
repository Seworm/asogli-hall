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

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(date));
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
  const allocations = (allocationsResult.data ?? []) as Allocation[];
  const blocks = (blocksResult.data ?? []) as Block[];
  const rooms = (roomsResult.data ?? []) as Room[];
  const beds = (bedsResult.data ?? []) as Bed[];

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
    activeAllocations.map((allocation) => allocation.student_id)
  );

  const unallocatedStudents = eligibleStudents.filter(
    (student) => !allocatedStudentIds.has(student.id)
  );

  const occupiedBeds = beds.filter(
    (bed) => bed.status === "occupied"
  );

  const availableBeds = beds.filter(
    (bed) => bed.status === "available"
  );

  const unavailableBeds = beds.filter(
    (bed) =>
      bed.status === "maintenance" ||
      bed.status === "inactive"
  );

  const maleStudents = eligibleStudents.filter(
    (student) => student.gender === "male"
  );

  const femaleStudents = eligibleStudents.filter(
    (student) => student.gender === "female"
  );

  const unknownGenderStudents = eligibleStudents.filter(
    (student) => student.gender === null
  );

  const occupancyRate =
    beds.length > 0
      ? Math.round((occupiedBeds.length / beds.length) * 100)
      : 0;

  const activationRate =
    eligibleStudents.length > 0
      ? Math.round(
          (activatedStudents.length / eligibleStudents.length) * 100
        )
      : 0;

  const allocationRate =
    eligibleStudents.length > 0
      ? Math.round(
          (activeAllocations.length / eligibleStudents.length) * 100
        )
      : 0;

  const generatedAt = new Date().toISOString();

  const reportData = {
  generatedAt,
  allocations: activeAllocations.map((allocation) => ({
    studentId: allocation.student_number,
    studentName: allocation.student_name,
    level: Number(
      eligibleStudents.find(
        (student) => student.id === allocation.student_id
      )?.level ?? 0
    ),
    programme:
      eligibleStudents.find(
        (student) => student.id === allocation.student_id
      )?.programme ?? "",
    gender: allocation.gender ?? "Not recorded",
    block: allocation.block_code,
    room: allocation.room_number,
    bed: allocation.bed_number,
    allocatedAt: allocation.allocated_at,
  })),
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

  return (
    <div
      id="admin-report"
      className="space-y-8"
    >
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-2xl font-bold">
            Reports
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Administrative reporting for Asogli Hall
            accommodation operations.
          </p>

          <p className="mt-2 text-xs text-slate-400">
            Generated: {formatDate(generatedAt)}
          </p>
        </div>

        <ReportActions data={reportData} />
      </section>

      {/* SUMMARY */}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Eligible students"
          value={eligibleStudents.length}
        />

        <Stat
          label="Activated"
          value={activatedStudents.length}
        />

        <Stat
          label="Allocated"
          value={activeAllocations.length}
        />

        <Stat
          label="Unallocated"
          value={unallocatedStudents.length}
        />
      </section>

      {/* PERFORMANCE */}

      <section className="grid gap-4 md:grid-cols-3">
        <ReportCard
          title="Activation"
          percentage={activationRate}
          description={`${activatedStudents.length} of ${eligibleStudents.length} eligible students activated`}
        />

        <ReportCard
          title="Allocation"
          percentage={allocationRate}
          description={`${activeAllocations.length} of ${eligibleStudents.length} eligible students allocated`}
        />

        <ReportCard
          title="Bed occupancy"
          percentage={occupancyRate}
          description={`${occupiedBeds.length} of ${beds.length} physical beds occupied`}
        />
      </section>

      {/* GENDER */}

      <section className="rounded-xl border bg-white">
        <div className="border-b px-6 py-5">
          <h3 className="font-bold">
            Gender readiness
          </h3>

          <p className="mt-1 text-sm text-slate-500">
            Based only on recorded student information.
          </p>
        </div>

        <div className="grid gap-4 p-6 md:grid-cols-3">
          <Stat
            label="Male"
            value={maleStudents.length}
          />

          <Stat
            label="Female"
            value={femaleStudents.length}
          />

          <Stat
            label="Not recorded"
            value={unknownGenderStudents.length}
          />
        </div>

        {unknownGenderStudents.length > 0 && (
          <div className="border-t border-amber-200 bg-amber-50 px-6 py-4 text-sm text-amber-900">
            Gender is missing for some students. Do not
            infer gender from names. Students without
            recorded gender cannot safely be allocated to
            gender-restricted rooms.
          </div>
        )}
      </section>

      {/* BED STATUS */}

      <section className="rounded-xl border bg-white">
        <div className="border-b px-6 py-5">
          <h3 className="font-bold">
            Bed inventory
          </h3>
        </div>

        <div className="grid gap-4 p-6 sm:grid-cols-3">
          <Stat
            label="Available"
            value={availableBeds.length}
          />

          <Stat
            label="Occupied"
            value={occupiedBeds.length}
          />

          <Stat
            label="Unavailable"
            value={unavailableBeds.length}
          />
        </div>
      </section>

      {/* BLOCK REPORT */}

      <section className="rounded-xl border bg-white">
        <div className="border-b px-6 py-5">
          <h3 className="font-bold">
            Block occupancy
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-6 py-3">Block</th>
                <th className="px-6 py-3">Rooms</th>
                <th className="px-6 py-3">Beds</th>
                <th className="px-6 py-3">Occupied</th>
                <th className="px-6 py-3">Available</th>
                <th className="px-6 py-3">Unavailable</th>
                <th className="px-6 py-3">Occupancy</th>
              </tr>
            </thead>

            <tbody className="divide-y">
              {blocks.map((block) => {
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

                const unavailable =
                  blockBeds.length -
                  occupied -
                  available;

                const rate =
                  blockBeds.length > 0
                    ? Math.round(
                        (occupied / blockBeds.length) * 100
                      )
                    : 0;

                return (
                  <tr key={block.id}>
                    <td className="px-6 py-4 font-bold">
                      {block.code}
                    </td>

                    <td className="px-6 py-4">
                      {blockRooms.length}
                    </td>

                    <td className="px-6 py-4">
                      {blockBeds.length}
                    </td>

                    <td className="px-6 py-4">
                      {occupied}
                    </td>

                    <td className="px-6 py-4">
                      {available}
                    </td>

                    <td className="px-6 py-4">
                      {unavailable}
                    </td>

                    <td className="px-6 py-4 font-semibold">
                      {rate}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* ALLOCATION REGISTER */}

      <section className="rounded-xl border bg-white">
        <div className="border-b px-6 py-5">
          <h3 className="font-bold">
            Active allocation register
          </h3>

          <p className="mt-1 text-sm text-slate-500">
            Current students with active bed allocations.
          </p>
        </div>

        {activeAllocations.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            No active allocations.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-3">Student ID</th>
                  <th className="px-6 py-3">Name</th>
                  <th className="px-6 py-3">Gender</th>
                  <th className="px-6 py-3">Block</th>
                  <th className="px-6 py-3">Room</th>
                  <th className="px-6 py-3">Bed</th>
                  <th className="px-6 py-3">Allocated</th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {activeAllocations.map((allocation) => (
                  <tr key={allocation.allocation_id}>
                    <td className="px-6 py-4 font-semibold">
                      {allocation.student_number}
                    </td>

                    <td className="px-6 py-4">
                      {allocation.student_name}
                    </td>

                    <td className="px-6 py-4">
                      {allocation.gender ?? "Not recorded"}
                    </td>

                    <td className="px-6 py-4">
                      {allocation.block_code}
                    </td>

                    <td className="px-6 py-4">
                      {allocation.room_number}
                    </td>

                    <td className="px-6 py-4">
                      {allocation.bed_number}
                    </td>

                    <td className="px-6 py-4">
                      {formatDate(allocation.allocated_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* UNALLOCATED */}

      <section className="rounded-xl border bg-white">
        <div className="border-b px-6 py-5">
          <h3 className="font-bold">
            Unallocated students
          </h3>

          <p className="mt-1 text-sm text-slate-500">
            Eligible active students who currently have no
            active allocation.
          </p>
        </div>

        {unallocatedStudents.length === 0 ? (
          <div className="p-6 text-sm text-green-700">
            All eligible active students are currently
            allocated.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-3">Student ID</th>
                  <th className="px-6 py-3">Name</th>
                  <th className="px-6 py-3">Level</th>
                  <th className="px-6 py-3">Programme</th>
                  <th className="px-6 py-3">Gender</th>
                  <th className="px-6 py-3">Activation</th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {unallocatedStudents.map((student) => (
                  <tr key={student.id}>
                    <td className="px-6 py-4 font-semibold">
                      {student.student_id}
                    </td>

                    <td className="px-6 py-4">
                      {student.student_name}
                    </td>

                    <td className="px-6 py-4">
                      {student.level}
                    </td>

                    <td className="px-6 py-4">
                      {student.programme}
                    </td>

                    <td className="px-6 py-4">
                      {student.gender ?? "Not recorded"}
                    </td>

                    <td className="px-6 py-4">
                      {student.access_code_used
                        ? "Activated"
                        : "Not activated"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-xl border bg-white p-5">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </div>

      <div className="mt-2 text-3xl font-bold">
        {value}
      </div>
    </div>
  );
}

function ReportCard({
  title,
  percentage,
  description,
}: {
  title: string;
  percentage: number;
  description: string;
}) {
  return (
    <div className="rounded-xl border bg-white p-6">
      <div className="text-sm font-semibold text-slate-500">
        {title}
      </div>

      <div className="mt-2 text-4xl font-bold">
        {percentage}%
      </div>

      <p className="mt-2 text-sm text-slate-500">
        {description}
      </p>
    </div>
  );
}

function ErrorBox({
  message,
}: {
  message: string;
}) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
      Failed to load report: {message}
    </div>
  );
}