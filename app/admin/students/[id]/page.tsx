import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BedDouble,
  Building2,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  Clock3,
  GraduationCap,
  Phone,
  UserRound,
  Users,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import GenderControl from "./GenderControl";
import AllocationControlPanel from "./AllocationControlPanel";
import DeleteStudentButton from "./DeleteStudentButton";

type Student = {
  id: string;
  student_id: string;
  student_name: string;
  level: number;
  programme: string;
  gender: "male" | "female" | null;
  eligible: boolean;
  access_code_used: boolean;
  activated_at: string | null;
  phone: string | null;
  is_active: boolean;
};

type AllocationHistory = {
  id: string;
  student_id: string;
  bed_id: string;
  bed_code: string;
  bed_number: number;
  room_id: string;
  room_code: string;
  room_number: string;
  floor: string;
  block_id: string;
  block_code: string;
  block_name: string;
  status: "active" | "cancelled" | "transferred";
  allocated_by: string | null;
  allocated_by_name: string | null;
  allocated_at: string;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  notes: string | null;
};

type Bed = {
  id: string;
  bed_number: number;
  bed_code: string;
  status:
    | "available"
    | "occupied"
    | "maintenance"
    | "inactive";
};

type Room = {
  id: string;
  block_id: string;
  floor: string;
  room_number: string;
  room_code: string;
  capacity: number;
  gender_rule:
    | "any"
    | "male_only"
    | "female_only";
  status:
    | "active"
    | "reserved"
    | "maintenance"
    | "inactive";
  block: {
    id: string;
    code: string;
    name: string;
  };
  beds: Bed[];
};

function formatDate(value: string | null) {
  if (!value) return "Not available";

  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(value));
}

function formatDateOnly(value: string | null) {
  if (!value) return "Not available";

  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(value));
}

function StatusBadge({
  children,
  tone,
}: {
  children: React.ReactNode;
  tone: "green" | "amber" | "red" | "slate" | "blue";
}) {
  const styles = {
    green:
      "bg-emerald-50 text-emerald-700 ring-emerald-600/10",
    amber:
      "bg-amber-50 text-amber-700 ring-amber-600/10",
    red:
      "bg-red-50 text-red-700 ring-red-600/10",
    slate:
      "bg-slate-100 text-slate-600 ring-slate-500/10",
    blue:
      "bg-blue-50 text-blue-700 ring-blue-600/10",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ${styles[tone]}`}
    >
      {children}
    </span>
  );
}

function InfoItem({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon?: React.ElementType;
}) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
      <div className="flex items-center gap-2">
        {Icon && (
          <Icon className="h-4 w-4 text-slate-400" />
        )}

        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
          {label}
        </p>
      </div>

      <p className="mt-2 break-words text-sm font-semibold text-slate-900">
        {value}
      </p>
    </div>
  );
}

function AllocationStatus({
  status,
}: {
  status: AllocationHistory["status"];
}) {
  if (status === "active") {
    return <StatusBadge tone="green">Active</StatusBadge>;
  }

  if (status === "transferred") {
    return (
      <StatusBadge tone="blue">
        Transferred
      </StatusBadge>
    );
  }

  return (
    <StatusBadge tone="slate">
      Cancelled
    </StatusBadge>
  );
}

export default async function StudentDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();

  const { data: student, error: studentError } =
    await supabase
      .from("students")
      .select(
        "id,student_id,student_name,level,programme,gender,eligible,access_code_used,activated_at,phone,is_active"
      )
      .eq("id", id)
      .maybeSingle();

  if (studentError || !student) {
    notFound();
  }

  const [
    { data: roomsData },
    { data: historyData },
  ] = await Promise.all([
    supabase
      .from("rooms")
      .select(
        `
          id,
          block_id,
          floor,
          room_number,
          room_code,
          capacity,
          gender_rule,
          status,
          blocks (
            id,
            code,
            name
          ),
          beds (
            id,
            bed_number,
            bed_code,
            status
          )
        `
      )
      .order("block_id")
      .order("room_number"),

    supabase.rpc(
      "get_student_allocation_history",
      {
        p_student_id: student.id,
      }
    ),
  ]);

  const history =
    (historyData as AllocationHistory[] | null) ?? [];

  const currentAllocation =
    history.find(
      (allocation) =>
        allocation.status === "active"
    ) ?? null;

  const rooms: Room[] = (roomsData ?? []).map(
    (room) => {
      const block = Array.isArray(room.blocks)
        ? room.blocks[0]
        : room.blocks;

      return {
        id: room.id,
        block_id: room.block_id,
        floor: room.floor,
        room_number: room.room_number,
        room_code: room.room_code,
        capacity: room.capacity,
        gender_rule: room.gender_rule,
        status: room.status,
        block: {
          id: block?.id ?? room.block_id,
          code: block?.code ?? "UNKNOWN",
          name: block?.name ?? "Unknown block",
        },
        beds: Array.isArray(room.beds)
          ? room.beds
          : [],
      };
    }
  );

  const currentRoom = currentAllocation
    ? rooms.find(
        (room) =>
          room.id === currentAllocation.room_id
      )
    : null;

  const currentRoomOccupied =
    currentRoom?.beds.filter(
      (bed) => bed.status === "occupied"
    ).length ?? 0;

  const availableBeds = rooms.reduce(
    (total, room) =>
      total +
      room.beds.filter(
        (bed) => bed.status === "available"
      ).length,
    0
  );

  const activeRooms = rooms.filter(
    (room) => room.status === "active"
  ).length;

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">

        {/* =====================================================
            HEADER
        ====================================================== */}

        <div className="mb-6">
          <Link
            href="/admin/students"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to students
          </Link>
        </div>

        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="p-6 sm:p-8">
            <div className="flex flex-col gap-7 lg:flex-row lg:items-start lg:justify-between">

              {/* Student identity */}

              <div className="flex min-w-0 gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-slate-950 text-white">
                  <UserRound className="h-6 w-6" />
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="truncate text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
                      {student.student_name}
                    </h1>

                    {student.is_active ? (
                      <StatusBadge tone="green">
                        Active
                      </StatusBadge>
                    ) : (
                      <StatusBadge tone="red">
                        Inactive
                      </StatusBadge>
                    )}
                  </div>

                  <p className="mt-2 text-sm text-slate-500">
                    {student.student_id} ·{" "}
                    {student.programme}
                  </p>
                </div>
              </div>

              {/* Delete action */}

              <div className="flex shrink-0 items-center">
                <DeleteStudentButton
                  studentId={student.id}
                  studentName={student.student_name}
                  hasActiveAllocation={Boolean(
                    currentAllocation
                  )}
                />
              </div>

            </div>

            {/* Student summary */}

            <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="min-w-[110px] rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                  Level
                </p>

                <p className="mt-2 text-lg font-semibold text-slate-950">
                  {student.level}
                </p>
              </div>

              <div className="min-w-[110px] rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                  Gender
                </p>

                <p className="mt-2 text-lg font-semibold capitalize text-slate-950">
                  {student.gender ?? "Unset"}
                </p>
              </div>

              <div className="min-w-[110px] rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                  Eligibility
                </p>

                <p
                  className={`mt-2 text-lg font-semibold ${
                    student.eligible
                      ? "text-emerald-600"
                      : "text-red-600"
                  }`}
                >
                  {student.eligible
                    ? "Eligible"
                    : "No"}
                </p>
              </div>

              <div className="min-w-[110px] rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                  Accommodation
                </p>

                <p className="mt-2 text-lg font-semibold text-slate-950">
                  {currentAllocation
                    ? "Allocated"
                    : "Unallocated"}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* =====================================================
            ALLOCATION CONTROL
        ====================================================== */}

        <div className="mt-6">
          <AllocationControlPanel
            student={student as Student}
            rooms={rooms}
            hasActiveAllocation={
              Boolean(currentAllocation)
            }
            currentBedId={
              currentAllocation?.bed_id ?? null
            }
          />
        </div>

        {/* =====================================================
            CURRENT ACCOMMODATION
        ====================================================== */}

        <section className="mt-6 rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-6 py-5 sm:px-7">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <Building2 className="h-5 w-5" />
              </div>

              <div>
                <h2 className="font-semibold text-slate-950">
                  Current accommodation
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  The student's active room and bed assignment.
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-7">
            {currentAllocation ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <InfoItem
                  label="Block"
                  value={`${currentAllocation.block_name} (${currentAllocation.block_code})`}
                  icon={Building2}
                />

                <InfoItem
                  label="Room"
                  value={`Room ${currentAllocation.room_number}`}
                  icon={Building2}
                />

                <InfoItem
                  label="Bed"
                  value={`Bed ${currentAllocation.bed_number} · ${currentAllocation.bed_code}`}
                  icon={BedDouble}
                />

                <InfoItem
                  label="Floor"
                  value={currentAllocation.floor}
                  icon={GraduationCap}
                />

                <InfoItem
                  label="Allocated"
                  value={formatDate(
                    currentAllocation.allocated_at
                  )}
                  icon={CalendarDays}
                />

                <InfoItem
                  label="Room occupancy"
                  value={`${currentRoomOccupied} / ${
                    currentRoom?.capacity ?? 4
                  } occupied`}
                  icon={Users}
                />

                <InfoItem
                  label="Allocation status"
                  value="Active"
                  icon={CheckCircle2}
                />

                <InfoItem
                  label="Allocation ID"
                  value={currentAllocation.id}
                  icon={Clock3}
                />
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-10 text-center">
                <BedDouble className="mx-auto h-8 w-8 text-slate-300" />

                <h3 className="mt-3 font-semibold text-slate-900">
                  No active accommodation
                </h3>

                <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
                  This student does not currently have an active room
                  or bed allocation.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* =====================================================
            STUDENT INFORMATION
        ====================================================== */}

        <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">

          <section className="rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-5 sm:px-7">
              <h2 className="font-semibold text-slate-950">
                Student information
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Official student record.
              </p>
            </div>

            <div className="grid gap-4 p-6 sm:grid-cols-2 sm:p-7">
              <InfoItem
                label="Student ID"
                value={student.student_id}
              />

              <InfoItem
                label="Full name"
                value={student.student_name}
              />

              <InfoItem
                label="Level"
                value={`Level ${student.level}`}
              />

              <InfoItem
                label="Programme"
                value={student.programme}
              />

              <InfoItem
                label="Gender"
                value={
                  student.gender
                    ? student.gender
                    : "Not set"
                }
              />

              <InfoItem
                label="Phone"
                value={student.phone || "Not provided"}
                icon={Phone}
              />
            </div>
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-5">
              <h2 className="font-semibold text-slate-950">
                Account
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Activation and accommodation status.
              </p>
            </div>

            <div className="space-y-3 p-6">
              <div className="flex items-center justify-between gap-4 rounded-2xl bg-slate-50 p-4">
                <span className="text-sm text-slate-500">
                  Account
                </span>

                <StatusBadge
                  tone={
                    student.is_active
                      ? "green"
                      : "red"
                  }
                >
                  {student.is_active
                    ? "Active"
                    : "Inactive"}
                </StatusBadge>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-2xl bg-slate-50 p-4">
                <span className="text-sm text-slate-500">
                  Access code
                </span>

                <StatusBadge
                  tone={
                    student.access_code_used
                      ? "green"
                      : "amber"
                  }
                >
                  {student.access_code_used
                    ? "Used"
                    : "Unused"}
                </StatusBadge>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                  Activated
                </p>

                <p className="mt-2 text-sm font-semibold text-slate-900">
                  {formatDateOnly(
                    student.activated_at
                  )}
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* =====================================================
            GENDER
        ====================================================== */}

        <section className="mt-6 rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="p-6 sm:p-7">
            <GenderControl
              studentId={student.id}
              currentGender={student.gender}
              locked={Boolean(currentAllocation)}
            />

            {currentAllocation && (
              <div className="mt-4 flex gap-3 rounded-2xl border border-amber-100 bg-amber-50 p-4">
                <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />

                <div>
                  <p className="text-sm font-semibold text-amber-900">
                    Gender is locked while allocated
                  </p>

                  <p className="mt-1 text-sm text-amber-800">
                    Cancel or transfer the current allocation
                    before changing the student's gender.
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* =====================================================
            SYSTEM CAPACITY SNAPSHOT
        ====================================================== */}

        <section className="mt-6 rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-6 py-5 sm:px-7">
            <h2 className="font-semibold text-slate-950">
              Hall availability snapshot
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Current allocation capacity visible to this page.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-px overflow-hidden bg-slate-100 sm:grid-cols-3">
            <div className="bg-white p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                Active rooms
              </p>

              <p className="mt-2 text-2xl font-semibold text-slate-950">
                {activeRooms}
              </p>
            </div>

            <div className="bg-white p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                Available beds
              </p>

              <p className="mt-2 text-2xl font-semibold text-emerald-600">
                {availableBeds}
              </p>
            </div>

            <div className="col-span-2 bg-white p-6 sm:col-span-1">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                Allocation history
              </p>

              <p className="mt-2 text-2xl font-semibold text-slate-950">
                {history.length}
              </p>
            </div>
          </div>
        </section>

        {/* =====================================================
            ALLOCATION HISTORY
        ====================================================== */}

        <section className="mt-6 rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-6 py-5 sm:px-7">
            <h2 className="font-semibold text-slate-950">
              Allocation history
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Complete accommodation history for this student.
            </p>
          </div>

          {history.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {history.map((allocation) => (
                <div
                  key={allocation.id}
                  className="p-6 sm:px-7"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-slate-950">
                          {allocation.block_name} · Room{" "}
                          {allocation.room_number} · Bed{" "}
                          {allocation.bed_number}
                        </h3>

                        <AllocationStatus
                          status={allocation.status}
                        />
                      </div>

                      <p className="mt-2 text-sm text-slate-500">
                        {allocation.block_code} ·{" "}
                        {allocation.room_code} ·{" "}
                        {allocation.bed_code}
                      </p>
                    </div>

                    <div className="shrink-0 text-left lg:text-right">
                      <p className="text-sm font-semibold text-slate-900">
                        {formatDate(
                          allocation.allocated_at
                        )}
                      </p>

                      {allocation.cancelled_at && (
                        <p className="mt-1 text-xs text-slate-500">
                          Ended{" "}
                          {formatDate(
                            allocation.cancelled_at
                          )}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <InfoItem
                      label="Floor"
                      value={allocation.floor}
                    />

                    <InfoItem
                      label="Allocated by"
                      value={
                        allocation.allocated_by_name ||
                        "System / unavailable"
                      }
                    />

                    <InfoItem
                      label="Reason"
                      value={
                        allocation.cancellation_reason ||
                        "No cancellation reason"
                      }
                    />
                  </div>

                  {allocation.notes && (
                    <div className="mt-4 rounded-2xl bg-slate-50 p-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                        Notes
                      </p>

                      <p className="mt-2 text-sm text-slate-700">
                        {allocation.notes}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="px-6 py-12 text-center">
              <Clock3 className="mx-auto h-8 w-8 text-slate-300" />

              <p className="mt-3 font-semibold text-slate-900">
                No allocation history
              </p>

              <p className="mt-1 text-sm text-slate-500">
                This student has never had an accommodation allocation.
              </p>
            </div>
          )}
        </section>

      </div>
    </main>
  );
}