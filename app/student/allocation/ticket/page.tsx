import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  BedDouble,
  Building2,
  CheckCircle2,
  FileText,
  MapPin,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import PrintTicketButton from "./PrintTicketButton";

type Student = {
  id: string;
  student_id: string;
  student_name: string;
  level: number;
  programme: string;
  gender: "male" | "female" | null;
  eligible: boolean;
  is_active: boolean;
};

type Allocation = {
  allocation_id?: string | null;
  id?: string | null;
  room_code?: string | null;
  room_number?: string | null;
  block_code?: string | null;
  block_name?: string | null;
  bed_number?: number | null;
  allocated_at?: string | null;
  status?: string | null;
};

function formatDate(value: string | null | undefined) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-GH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Accra",
  }).format(date);
}

function getBlockName(allocation: Allocation) {
  if (allocation.block_name) return allocation.block_name;

  if (allocation.block_code) {
    return allocation.block_code;
  }

  if (allocation.room_code) {
    return allocation.room_code.split("-")[0] || "Unknown";
  }

  return "Unknown";
}

function getBlockCode(allocation: Allocation) {
  if (allocation.block_code) return allocation.block_code;

  if (allocation.room_code) {
    return allocation.room_code.split("-")[0] || "";
  }

  return "";
}

function getRoomNumber(allocation: Allocation) {
  if (allocation.room_number) return allocation.room_number;

  if (allocation.room_code) {
    const parts = allocation.room_code.split("-");
    return parts.slice(1).join("-") || allocation.room_code;
  }

  return "Not available";
}

function getAllocationReference(allocation: Allocation) {
  const allocationId = allocation.allocation_id ?? allocation.id;

  if (allocationId) {
    return `ASOGLI-${allocationId}`;
  }

  return "System-generated allocation record";
}

export default async function StudentAllocationTicketPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: studentData, error: studentError } = await supabase
    .from("students")
    .select(
      "id, student_id, student_name, level, programme, gender, eligible, is_active"
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (studentError || !studentData) {
    redirect("/login");
  }

  const student = studentData as Student;

  if (!student.is_active) {
    redirect("/login");
  }

  if (!student.eligible) {
    redirect("/student/allocation");
  }

  const { data: allocationData, error: allocationError } =
    await supabase.rpc("my_allocation");

  if (allocationError) {
    redirect("/student/allocation");
  }

  const allocationRows = Array.isArray(allocationData)
    ? allocationData
    : allocationData
      ? [allocationData]
      : [];

  const allocation = allocationRows[0] as Allocation | undefined;

  if (!allocation) {
    redirect("/student/allocation");
  }

  const blockName = getBlockName(allocation);
  const blockCode = getBlockCode(allocation);
  const roomNumber = getRoomNumber(allocation);
  const bedNumber = allocation.bed_number ?? null;

  const roomCode =
    allocation.room_code ??
    (blockCode && roomNumber ? `${blockCode}-${roomNumber}` : "Not available");

  const accommodationCode =
    bedNumber !== null && roomCode !== "Not available"
      ? `${roomCode}-${bedNumber}`
      : roomCode;

  const allocationReference = getAllocationReference(allocation);

  return (
    <>
      <style>{`
        @page {
          size: A4;
          margin: 12mm;
        }

        @media print {
          html,
          body {
            background: white !important;
          }

          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }

          .ticket-page {
            min-height: auto !important;
            padding: 0 !important;
            background: white !important;
          }

          .ticket-card {
            max-width: none !important;
            margin: 0 !important;
            border: 0 !important;
            box-shadow: none !important;
          }

          .print-hide {
            display: none !important;
          }

          .avoid-break {
            break-inside: avoid;
            page-break-inside: avoid;
          }
        }
      `}</style>

      <main className="ticket-page min-h-screen bg-[#f4f6f3] px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-3xl">
          {/* Screen-only controls */}
          <div className="print-hide mb-5 flex items-center justify-between gap-3">
            <Link
              href="/student/allocation"
              className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:border-gray-300 hover:bg-gray-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to allocation
            </Link>

            <PrintTicketButton />
          </div>

          {/* Ticket */}
          <section className="ticket-card overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-xl">
            {/* Header */}
            <header className="bg-[#173f35] px-6 py-7 text-white sm:px-10">
              <div className="flex items-start justify-between gap-5">
                <div>
                  <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#e7d79b]">
                    <Building2 className="h-3.5 w-3.5" />
                    Asogli Hall
                  </div>

                  <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                    Accommodation / Bed Allocation Ticket
                  </h1>

                  <p className="mt-2 text-sm text-white/70">
                    Official student accommodation record
                  </p>
                </div>

                <div className="shrink-0 rounded-2xl border border-emerald-200/20 bg-white/10 px-3 py-2 text-center">
                  <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-300" />
                  <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                    Active
                  </p>
                </div>
              </div>
            </header>

            {/* Accommodation hero */}
            <div className="border-b border-gray-200 bg-[#fafbf9] px-6 py-8 sm:px-10">
              <div className="text-center">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-gray-500">
                  Accommodation Code
                </p>

                <div className="mt-3 text-4xl font-black tracking-tight text-[#173f35] sm:text-5xl">
                  {accommodationCode}
                </div>

                <p className="mt-3 text-sm text-gray-500">
                  {blockName} Block · Room {roomNumber} · Bed{" "}
                  {bedNumber ?? "N/A"}
                </p>
              </div>
            </div>

            <div className="px-6 py-8 sm:px-10">
              {/* Student details */}
              <div className="avoid-break">
                <div className="mb-4 flex items-center gap-2">
                  <UserRound className="h-5 w-5 text-[#173f35]" />
                  <h2 className="text-base font-bold text-gray-900">
                    Student Details
                  </h2>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <DetailCard
                    label="Full Name"
                    value={student.student_name}
                  />

                  <DetailCard
                    label="Student ID"
                    value={student.student_id}
                  />

                  <DetailCard
                    label="Programme"
                    value={student.programme}
                  />

                  <DetailCard
                    label="Level"
                    value={`Level ${student.level}`}
                  />

                  <DetailCard
                    label="Gender"
                    value={
                      student.gender
                        ? student.gender.charAt(0).toUpperCase() +
                          student.gender.slice(1)
                        : "Not specified"
                    }
                  />

                  <DetailCard
                    label="Allocation Status"
                    value="ACTIVE"
                    valueClassName="font-bold text-emerald-700"
                  />
                </div>
              </div>

              {/* Accommodation details */}
              <div className="avoid-break mt-8">
                <div className="mb-4 flex items-center gap-2">
                  <BedDouble className="h-5 w-5 text-[#173f35]" />
                  <h2 className="text-base font-bold text-gray-900">
                    Accommodation Details
                  </h2>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <DetailCard label="Block" value={blockName} />

                  <DetailCard
                    label="Room"
                    value={`Room ${roomNumber}`}
                  />

                  <DetailCard
                    label="Bed"
                    value={
                      bedNumber !== null
                        ? `Bed ${bedNumber}`
                        : "Not available"
                    }
                  />

                  <DetailCard
                    label="Room Code"
                    value={roomCode}
                  />

                  <DetailCard
                    label="Allocation Date"
                    value={formatDate(allocation.allocated_at)}
                  />

                  <DetailCard
                    label="Reference"
                    value={allocationReference}
                    small
                  />
                </div>
              </div>

              {/* Official notice */}
              <div className="avoid-break mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-5">
                <div className="flex gap-3">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />

                  <div>
                    <h3 className="font-bold text-amber-900">
                      Important Notice
                    </h3>

                    <p className="mt-1.5 text-sm leading-6 text-amber-800">
                      This ticket confirms the accommodation currently
                      recorded for the student in the Asogli Hall
                      Accommodation System. Students should retain this ticket
                      for accommodation verification and hall administration
                      purposes.
                    </p>
                  </div>
                </div>
              </div>

              {/* Verification */}
              <div className="avoid-break mt-8 rounded-2xl border border-gray-200 bg-gray-50 p-5">
                <div className="flex items-start gap-3">
                  <FileText className="mt-0.5 h-5 w-5 shrink-0 text-[#173f35]" />

                  <div>
                    <h3 className="font-bold text-gray-900">
                      Digital Record
                    </h3>

                    <p className="mt-1 text-sm leading-6 text-gray-600">
                      This ticket is digitally generated from the student&apos;s
                      current allocation record. The accommodation code and
                      allocation reference should correspond with the record
                      maintained by the Asogli Hall Accommodation System.
                    </p>
                  </div>
                </div>
              </div>

              {/* Signature area */}
              <div className="avoid-break mt-12 grid gap-10 sm:grid-cols-2">
                <div>
                  <div className="border-t border-gray-400 pt-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Student
                    </p>
                  </div>
                </div>

                <div>
                  <div className="border-t border-gray-400 pt-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Hall Administration
                    </p>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <footer className="mt-10 border-t border-gray-200 pt-5 text-center">
                <div className="flex items-center justify-center gap-2 text-xs font-semibold text-gray-500">
                  <MapPin className="h-3.5 w-3.5" />
                  Asogli Hall Accommodation System
                </div>

                <p className="mt-1 text-[11px] text-gray-400">
                  This ticket is digitally generated and does not require a
                  handwritten alteration.
                </p>
              </footer>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}

function DetailCard({
  label,
  value,
  valueClassName = "",
  small = false,
}: {
  label: string;
  value: string;
  valueClassName?: string;
  small?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4">
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-gray-400">
        {label}
      </p>

      <p
        className={`mt-1.5 break-words font-semibold text-gray-900 ${
          small ? "text-xs" : "text-sm"
        } ${valueClassName}`}
      >
        {value}
      </p>
    </div>
  );
}