import { createClient } from "@/lib/supabase/server";
import ReportCentre from "./ReportCentre";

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

function blockSort(a: Block, b: Block) {
  const ai = BLOCK_ORDER.indexOf(a.code);
  const bi = BLOCK_ORDER.indexOf(b.code);

  return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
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
  const blocks = [...((blocksResult.data ?? []) as Block[])].sort(
    blockSort
  );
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

  const blockReports = blocks.map((block) => {
    const blockRooms = rooms.filter(
      (room) => room.block_id === block.id
    );

    const roomIds = new Set(blockRooms.map((room) => room.id));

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
      id: block.id,
      code: block.code,
      name: block.name,
      roomCount: blockRooms.length,
      bedCount: blockBeds.length,
      occupied,
      available,
      maintenance,
      inactive,
      occupancyRate:
        blockBeds.length === 0
          ? 0
          : Math.round((occupied / blockBeds.length) * 100),
    };
  });

  const roomReports = rooms.map((room) => {
    const block = blocks.find(
      (item) => item.id === room.block_id
    );

    const roomBeds = beds.filter(
      (bed) => bed.room_id === room.id
    );

    const occupied = roomBeds.filter(
      (bed) => bed.status === "occupied"
    ).length;

    const available = roomBeds.filter(
      (bed) => bed.status === "available"
    ).length;

    return {
      id: room.id,
      block: block?.code ?? "—",
      blockName: block?.name ?? "—",
      floor: room.floor,
      roomNumber: room.room_number,
      roomCode: room.room_code,
      capacity: room.capacity,
      genderRule: room.gender_rule,
      status: room.status,
      occupied,
      available,
      maintenance: roomBeds.filter(
        (bed) => bed.status === "maintenance"
      ).length,
      inactive: roomBeds.filter(
        (bed) => bed.status === "inactive"
      ).length,
      occupancyRate:
        room.capacity === 0
          ? 0
          : Math.round((occupied / room.capacity) * 100),
    };
  });

  const bedReports = beds.map((bed) => {
    const room = rooms.find(
      (item) => item.id === bed.room_id
    );

    const block = blocks.find(
      (item) => item.id === room?.block_id
    );

    const occupant = activeAllocations.find(
      (allocation) => allocation.bed_id === bed.id
    );

    return {
      id: bed.id,
      bedCode: bed.bed_code,
      bedNumber: bed.bed_number,
      status: bed.status,
      roomCode: room?.room_code ?? "—",
      roomNumber: room?.room_number ?? "—",
      block: block?.code ?? "—",
      occupantName: occupant?.student_name ?? null,
      occupantId: occupant?.student_number ?? null,
    };
  });

  const studentReports = students.map((student) => {
    const allocation = activeAllocations.find(
      (item) => item.student_id === student.id
    );

    return {
      id: student.id,
      studentId: student.student_id,
      studentName: student.student_name,
      level: student.level,
      programme: student.programme,
      gender: student.gender,
      eligible: student.eligible,
      active: student.is_active,
      activated: student.access_code_used,
      allocated: Boolean(allocation),
      block: allocation?.block_code ?? null,
      room: allocation?.room_number ?? null,
      bed: allocation?.bed_number ?? null,
    };
  });

  const allocationReports = activeAllocations.map((allocation) => {
    const student = students.find(
      (item) => item.id === allocation.student_id
    );

    return {
      allocationId: allocation.allocation_id,
      studentId: allocation.student_number,
      studentName: allocation.student_name,
      level: student?.level ?? null,
      programme: student?.programme ?? "—",
      gender: allocation.gender,
      block: allocation.block_code,
      blockName: allocation.block_name,
      room: allocation.room_number,
      bed: allocation.bed_number,
      allocatedAt: allocation.allocated_at,
    };
  });

  const unallocatedReports = unallocatedStudents.map((student) => ({
    studentId: student.student_id,
    studentName: student.student_name,
    level: student.level,
    programme: student.programme,
    gender: student.gender,
    activated: student.access_code_used,
  }));

  const eligibleMale = eligibleStudents.filter(
    (student) => student.gender === "male"
  ).length;

  const eligibleFemale = eligibleStudents.filter(
    (student) => student.gender === "female"
  ).length;

  const unknownGender = eligibleStudents.filter(
    (student) => student.gender === null
  ).length;

  const occupiedBeds = beds.filter(
    (bed) => bed.status === "occupied"
  ).length;

  const availableBeds = beds.filter(
    (bed) => bed.status === "available"
  ).length;

  const maintenanceBeds = beds.filter(
    (bed) => bed.status === "maintenance"
  ).length;

  const inactiveBeds = beds.filter(
    (bed) => bed.status === "inactive"
  ).length;

  const activeRooms = rooms.filter(
    (room) => room.status === "active"
  ).length;

  const reservedRooms = rooms.filter(
    (room) => room.status === "reserved"
  ).length;

  const maintenanceRooms = rooms.filter(
    (room) => room.status === "maintenance"
  ).length;

  const inactiveRooms = rooms.filter(
    (room) => room.status === "inactive"
  ).length;

  const generatedAt = new Date().toISOString();

  const reportData = {
    generatedAt,

    students: studentReports,
    allocations: allocationReports,
    unallocated: unallocatedReports,
    blocks: blockReports,
    rooms: roomReports,
    beds: bedReports,

    summary: {
      totalStudents: students.length,
      eligibleStudents: eligibleStudents.length,
      activatedStudents: activatedStudents.length,
      activeAllocations: activeAllocations.length,
      unallocatedStudents: unallocatedStudents.length,

      totalBeds: beds.length,
      occupiedBeds,
      availableBeds,
      maintenanceBeds,
      inactiveBeds,

      totalRooms: rooms.length,
      activeRooms,
      reservedRooms,
      maintenanceRooms,
      inactiveRooms,

      maleStudents: eligibleMale,
      femaleStudents: eligibleFemale,
      unknownGender,

      activationRate:
        eligibleStudents.length === 0
          ? 0
          : Math.round(
              (activatedStudents.length /
                eligibleStudents.length) *
                100
            ),

      allocationRate:
        eligibleStudents.length === 0
          ? 0
          : Math.round(
              (activeAllocations.length /
                eligibleStudents.length) *
                100
            ),

      occupancyRate:
        beds.length === 0
          ? 0
          : Math.round(
              (occupiedBeds / beds.length) * 100
            ),

      genderCompletionRate:
        eligibleStudents.length === 0
          ? 0
          : Math.round(
              ((eligibleStudents.length -
                unknownGender) /
                eligibleStudents.length) *
                100
            ),
    },
  };

  return <ReportCentre data={reportData} />;
}

function ErrorBox({ message }: { message: string }) {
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