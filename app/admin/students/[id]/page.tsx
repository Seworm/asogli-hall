import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BedDouble,
  Building2,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  GraduationCap,
  Phone,
  UserRound,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import GenderControl from "./GenderControl";

type Allocation = {
  id: string;
  status: string;
  allocated_at: string;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  bed_id: string;
};

type Bed = {
  id: string;
  bed_code: string;
  bed_number: number;
  room_id: string;
};

type Room = {
  id: string;
  room_code: string;
  room_number: string;
  floor: string;
  block_id: string;
};

type Block = {
  code: string;
  name: string;
};

function formatDate(date: string | null) {
  if (!date) {
    return "Not recorded";
  }

  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(date));
}

export default async function StudentDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();

  const { data: student, error: studentError } = await supabase
    .from("students")
    .select(
      "id,student_id,student_name,level,programme,gender,eligible,access_code_used,activated_at,phone,is_active"
    )
    .eq("id", id)
    .maybeSingle();

  if (studentError) {
    throw new Error(`Failed to load student: ${studentError.message}`);
  }

  if (!student) {
    notFound();
  }

  const { data: allocation } = await supabase
    .from("allocations")
    .select(
      "id,status,allocated_at,cancelled_at,cancellation_reason,bed_id"
    )
    .eq("student_id", id)
    .order("allocated_at", {
      ascending: false,
    })
    .limit(1)
    .maybeSingle();

  let bed: Bed | null = null;
  let room: Room | null = null;
  let block: Block | null = null;

  if (allocation?.bed_id) {
    const { data: bedData } = await supabase
      .from("beds")
      .select("id,bed_code,bed_number,room_id")
      .eq("id", allocation.bed_id)
      .maybeSingle();

    bed = bedData as Bed | null;

    if (bed?.room_id) {
      const { data: roomData } = await supabase
        .from("rooms")
        .select("id,room_code,room_number,floor,block_id")
        .eq("id", bed.room_id)
        .maybeSingle();

      if (roomData) {
        room = roomData as Room;

        const { data: blockData } = await supabase
          .from("blocks")
          .select("code,name")
          .eq("id", roomData.block_id)
          .maybeSingle();

        block = blockData as Block | null;
      }
    }
  }

  const hasActiveAllocation = allocation?.status === "active";

  const allocationLocation =
    hasActiveAllocation && bed && room
      ? `${block?.name ?? block?.code ?? "Unknown block"} · Room ${
          room.room_number
        } · Bed ${bed.bed_number}`
      : null;

  return (
    <div className="min-h-full space-y-6 pb-10">
      {/* BACK */}
      <Link
        href="/admin/students"
        className="group inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
        Back to students
      </Link>

      {/* HERO */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="relative p-6 sm:p-8">
          <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-slate-100 blur-3xl" />

          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-sm">
                <UserRound className="h-7 w-7" />
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                    {student.student_name}
                  </h1>

                  <StatusBadge
                    active={student.is_active}
                    activeLabel="Active"
                    inactiveLabel="Inactive"
                  />
                </div>

                <p className="mt-1 font-mono text-sm text-slate-500">
                  {student.student_id}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:min-w-[520px]">
              <SummaryItem
                icon={GraduationCap}
                label="Level"
                value={String(student.level)}
              />

              <SummaryItem
                icon={UserRound}
                label="Gender"
                value={student.gender ?? "Not set"}
                warning={!student.gender}
              />

              <SummaryItem
                icon={CheckCircle2}
                label="Eligibility"
                value={student.eligible ? "Eligible" : "Not eligible"}
                warning={!student.eligible}
              />

              <SummaryItem
                icon={BedDouble}
                label="Accommodation"
                value={hasActiveAllocation ? "Allocated" : "Unallocated"}
                warning={!hasActiveAllocation}
              />
            </div>
          </div>
        </div>
      </section>

      {/* MAIN GRID */}
      <div className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
        {/* STUDENT INFORMATION */}
        <section className="rounded-3xl border border-slate-200 bg-white shadow-sm">
          <SectionHeader
            icon={UserRound}
            title="Student information"
            description="Official student details and account status."
          />

          <div className="grid gap-px overflow-hidden rounded-b-3xl bg-slate-200 sm:grid-cols-2">
            <Info
              label="Student ID"
              value={student.student_id}
              icon={UserRound}
            />

            <Info
              label="Full name"
              value={student.student_name}
              icon={UserRound}
            />

            <Info
              label="Level"
              value={String(student.level)}
              icon={GraduationCap}
            />

            <Info
              label="Programme"
              value={student.programme}
              icon={GraduationCap}
            />

            <Info
              label="Gender"
              value={student.gender ?? "Not recorded"}
              icon={UserRound}
              warning={!student.gender}
            />

            <Info
              label="Phone"
              value={student.phone ?? "Not recorded"}
              icon={Phone}
              warning={!student.phone}
            />

            <Info
              label="Eligibility"
              value={student.eligible ? "Eligible" : "Not eligible"}
              icon={CheckCircle2}
              warning={!student.eligible}
            />

            <Info
              label="Account"
              value={
                student.access_code_used
                  ? "Activated"
                  : "Access code not used"
              }
              icon={CheckCircle2}
              warning={!student.access_code_used}
            />

            <Info
              label="Activated"
              value={formatDate(student.activated_at)}
              icon={CalendarDays}
            />
          </div>
        </section>

        {/* ACCOUNT OVERVIEW */}
        <section className="rounded-3xl border border-slate-200 bg-white shadow-sm">
          <SectionHeader
            icon={CheckCircle2}
            title="Account overview"
            description="Activation and eligibility status."
          />

          <div className="space-y-4 p-5 sm:p-6">
            <StatusRow
              label="Student account"
              value={student.is_active ? "Active" : "Inactive"}
              active={student.is_active}
            />

            <StatusRow
              label="Access code"
              value={
                student.access_code_used ? "Used" : "Not activated"
              }
              active={student.access_code_used}
            />

            <StatusRow
              label="Accommodation eligibility"
              value={student.eligible ? "Eligible" : "Not eligible"}
              active={student.eligible}
            />

            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Activation date
              </p>

              <p className="mt-2 text-sm font-semibold text-slate-800">
                {formatDate(student.activated_at)}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* GENDER CONTROL */}
      <section className="rounded-3xl border border-slate-200 bg-white shadow-sm">
        <SectionHeader
          icon={UserRound}
          title="Gender control"
          description="Manage the student's gender classification used for accommodation rules."
        />

        <div className="p-5 sm:p-6">
          <GenderControl
            studentId={student.id}
            currentGender={student.gender}
            locked={hasActiveAllocation}
          />

          {hasActiveAllocation && (
            <div className="mt-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />

              <div>
                <p className="text-sm font-semibold text-amber-900">
                  Gender is locked
                </p>

                <p className="mt-1 text-sm leading-6 text-amber-800">
                  This student currently has an active accommodation
                  allocation. The gender cannot be changed until the
                  allocation is no longer active.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ACCOMMODATION */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <SectionHeader
          icon={Building2}
          title="Accommodation"
          description="Current and most recent accommodation record."
        />

        <div className="p-5 sm:p-6">
          {!allocation ? (
            <EmptyAllocation />
          ) : (
            <div className="space-y-6">
              {/* CURRENT LOCATION */}
              {hasActiveAllocation && bed && room ? (
                <div className="overflow-hidden rounded-2xl border border-slate-200">
                  <div className="border-b border-slate-200 bg-slate-50 px-5 py-4">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                          Current accommodation
                        </p>

                        <p className="mt-1 text-lg font-bold text-slate-950">
                          {allocationLocation}
                        </p>
                      </div>

                      <div className="hidden rounded-xl bg-white p-3 shadow-sm sm:block">
                        <BedDouble className="h-6 w-6 text-slate-700" />
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-px bg-slate-200 sm:grid-cols-2 lg:grid-cols-4">
                    <AccommodationItem
                      label="Block"
                      value={block?.name ?? block?.code ?? "Unknown"}
                    />

                    <AccommodationItem
                      label="Room"
                      value={room.room_number}
                    />

                    <AccommodationItem
                      label="Floor"
                      value={room.floor}
                    />

                    <AccommodationItem
                      label="Bed"
                      value={`Bed ${bed.bed_number}`}
                    />
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
                  <div className="flex items-start gap-3">
                    <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />

                    <div>
                      <p className="font-semibold text-amber-900">
                        Allocation record needs attention
                      </p>

                      <p className="mt-1 text-sm leading-6 text-amber-800">
                        The latest allocation is marked as{" "}
                        <span className="font-semibold">
                          {allocation.status}
                        </span>
                        , but the current room or bed details could not
                        be resolved.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* ALLOCATION STATUS */}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    Allocation record
                  </h3>

                  <AllocationStatus status={allocation.status} />
                </div>

                <div className="grid gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 sm:grid-cols-2">
                  <Info
                    label="Allocated"
                    value={formatDate(allocation.allocated_at)}
                    icon={CalendarDays}
                  />

                  <Info
                    label="Bed code"
                    value={bed?.bed_code ?? allocation.bed_id}
                    icon={BedDouble}
                  />

                  {allocation.cancelled_at && (
                    <Info
                      label="Cancelled"
                      value={formatDate(allocation.cancelled_at)}
                      icon={CalendarDays}
                    />
                  )}

                  {allocation.cancellation_reason && (
                    <Info
                      label="Cancellation reason"
                      value={allocation.cancellation_reason}
                      icon={CircleAlert}
                    />
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

/* ============================================================
   UI COMPONENTS
============================================================ */

function SectionHeader({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof UserRound;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3 border-b border-slate-100 p-5 sm:p-6">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100">
        <Icon className="h-5 w-5 text-slate-700" />
      </div>

      <div>
        <h2 className="font-bold tracking-tight text-slate-950">
          {title}
        </h2>

        <p className="mt-1 text-sm leading-5 text-slate-500">
          {description}
        </p>
      </div>
    </div>
  );
}

function SummaryItem({
  icon: Icon,
  label,
  value,
  warning = false,
}: {
  icon: typeof UserRound;
  label: string;
  value: string;
  warning?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white/80 p-3">
      <Icon className="h-4 w-4 text-slate-400" />

      <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </p>

      <p
        className={`mt-1 truncate text-sm font-bold ${
          warning ? "text-amber-600" : "text-slate-900"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function Info({
  label,
  value,
  warning = false,
  icon: Icon,
}: {
  label: string;
  value: string;
  warning?: boolean;
  icon?: typeof UserRound;
}) {
  return (
    <div className="bg-white p-5 transition hover:bg-slate-50">
      <div className="flex items-center gap-2">
        {Icon && <Icon className="h-3.5 w-3.5 text-slate-400" />}

        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          {label}
        </p>
      </div>

      <p
        className={`mt-2 break-words text-sm font-semibold ${
          warning ? "text-amber-600" : "text-slate-900"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function AccommodationItem({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="bg-white p-5">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </p>

      <p className="mt-2 text-sm font-bold text-slate-950">{value}</p>
    </div>
  );
}

function StatusBadge({
  active,
  activeLabel,
  inactiveLabel,
}: {
  active: boolean;
  activeLabel: string;
  inactiveLabel: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
        active
          ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
          : "bg-slate-100 text-slate-500 ring-1 ring-inset ring-slate-200"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          active ? "bg-emerald-500" : "bg-slate-400"
        }`}
      />

      {active ? activeLabel : inactiveLabel}
    </span>
  );
}

function StatusRow({
  label,
  value,
  active,
}: {
  label: string;
  value: string;
  active: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-100 p-4">
      <span className="text-sm font-medium text-slate-600">{label}</span>

      <span
        className={`rounded-full px-2.5 py-1 text-xs font-bold ${
          active
            ? "bg-emerald-50 text-emerald-700"
            : "bg-slate-100 text-slate-500"
        }`}
      >
        {value}
      </span>
    </div>
  );
}

function AllocationStatus({ status }: { status: string }) {
  const styles =
    status === "active"
      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
      : status === "cancelled"
        ? "bg-red-50 text-red-700 ring-red-200"
        : "bg-amber-50 text-amber-700 ring-amber-200";

  return (
    <span
      className={`rounded-full px-3 py-1.5 text-xs font-bold capitalize ring-1 ring-inset ${styles}`}
    >
      {status}
    </span>
  );
}

function EmptyAllocation() {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        <BedDouble className="h-6 w-6 text-slate-400" />
      </div>

      <h3 className="mt-4 text-sm font-bold text-slate-900">
        No allocation record
      </h3>

      <p className="mt-1 max-w-sm text-sm leading-6 text-slate-500">
        This student has not been allocated a bed yet.
      </p>
    </div>
  );
}
