import Link from "next/link";
import { notFound } from "next/navigation";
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

  const { data: student, error: studentError } =
    await supabase
      .from("students")
      .select(
        "id,student_id,student_name,level,programme,gender,eligible,access_code_used,activated_at,phone,is_active"
      )
      .eq("id", id)
      .maybeSingle();

  if (studentError) {
    throw new Error(
      `Failed to load student: ${studentError.message}`
    );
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
        .select(
          "id,room_code,room_number,floor,block_id"
        )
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

  const hasActiveAllocation =
    allocation?.status === "active";

  const allocationLocation =
    hasActiveAllocation && bed && room
      ? `${block?.name ?? block?.code ?? "Unknown block"} · Room ${room.room_number} · Bed ${bed.bed_number}`
      : null;

  return (
    <div className="space-y-8">
      {/* BACK */}

      <Link
        href="/admin/students"
        className="inline-block text-sm font-semibold underline"
      >
        ← Back to students
      </Link>

      {/* HEADER */}

      <section>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {student.student_name}
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              {student.student_id}
            </p>
          </div>

          <div
            className={`inline-flex w-fit rounded-full px-3 py-1 text-xs font-semibold ${
              student.is_active
                ? "bg-green-100 text-green-700"
                : "bg-slate-200 text-slate-600"
            }`}
          >
            {student.is_active
              ? "Active student"
              : "Inactive student"}
          </div>
        </div>
      </section>

      {/* STUDENT INFORMATION */}

      <section>
        <h2 className="mb-4 text-lg font-bold">
          Student information
        </h2>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Info
            label="Student ID"
            value={student.student_id}
          />

          <Info
            label="Name"
            value={student.student_name}
          />

          <Info
            label="Level"
            value={String(student.level)}
          />

          <Info
            label="Programme"
            value={student.programme}
          />

          <Info
            label="Gender"
            value={
              student.gender
                ? student.gender
                : "Not recorded"
            }
            warning={!student.gender}
          />

          <Info
            label="Phone"
            value={
              student.phone ?? "Not recorded"
            }
          />

          <Info
            label="Eligibility"
            value={
              student.eligible
                ? "Eligible"
                : "Not eligible"
            }
            warning={!student.eligible}
          />

          <Info
            label="Account"
            value={
              student.access_code_used
                ? "Activated"
                : "Not activated"
            }
            warning={!student.access_code_used}
          />

          <Info
            label="Activated"
            value={formatDate(student.activated_at)}
          />
        </div>
      </section>

      {/* GENDER CONTROL */}

      <section>
        <h2 className="mb-4 text-lg font-bold">
          Gender control
        </h2>

        <GenderControl
          studentId={student.id}
          currentGender={student.gender}
          locked={hasActiveAllocation}
        />
      </section>

      {/* ALLOCATION */}

      <section className="rounded-2xl border bg-white">
        <div className="border-b p-6">
          <h2 className="text-lg font-bold">
            Accommodation
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Current and most recent accommodation record.
          </p>
        </div>

        <div className="p-6">
          {!allocation ? (
            <div className="rounded-xl border border-dashed p-6 text-center">
              <p className="font-semibold">
                No allocation record
              </p>

              <p className="mt-1 text-sm text-slate-500">
                This student has not been allocated a bed.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* STATUS */}

              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm font-semibold">
                  Allocation status:
                </span>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                    allocation.status === "active"
                      ? "bg-green-100 text-green-700"
                      : allocation.status === "cancelled"
                      ? "bg-red-100 text-red-700"
                      : "bg-amber-100 text-amber-700"
                  }`}
                >
                  {allocation.status}
                </span>
              </div>

              {/* LOCATION */}

              {hasActiveAllocation && (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                  <Info
                    label="Block"
                    value={
                      block?.name ??
                      block?.code ??
                      "Unknown"
                    }
                  />

                  <Info
                    label="Room"
                    value={
                      room?.room_number ??
                      "Unknown"
                    }
                  />

                  <Info
                    label="Floor"
                    value={
                      room?.floor ??
                      "Unknown"
                    }
                  />

                  <Info
                    label="Bed"
                    value={
                      bed
                        ? `Bed ${bed.bed_number}`
                        : "Unknown"
                    }
                  />
                </div>
              )}

              {/* ALLOCATION DETAILS */}

              <div className="grid gap-4 md:grid-cols-2">
                <Info
                  label="Allocated"
                  value={formatDate(
                    allocation.allocated_at
                  )}
                />

                <Info
                  label="Bed code"
                  value={
                    bed?.bed_code ??
                    allocation.bed_id
                  }
                />

                {allocation.cancelled_at && (
                  <Info
                    label="Cancelled"
                    value={formatDate(
                      allocation.cancelled_at
                    )}
                  />
                )}

                {allocation.cancellation_reason && (
                  <Info
                    label="Cancellation reason"
                    value={
                      allocation.cancellation_reason
                    }
                  />
                )}
              </div>

              {allocationLocation && (
                <div className="rounded-xl bg-slate-50 p-4">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Current accommodation
                  </div>

                  <div className="mt-2 font-bold">
                    {allocationLocation}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function Info({
  label,
  value,
  warning = false,
}: {
  label: string;
  value: string;
  warning?: boolean;
}) {
  return (
    <div className="rounded-xl border bg-white p-5">
      <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </div>

      <div
        className={`mt-2 break-words font-semibold ${
          warning ? "text-amber-600" : ""
        }`}
      >
        {value}
      </div>
    </div>
  );
}