import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  BedDouble,
  Building2,
  CalendarDays,
  CheckCircle2,
  FileText,
  MapPin,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import PrintTicketButton from "./PrintTicketButton";

type Allocation = {
  allocation_id?: string;
  allocated_at?: string;
  status?: string;
  bed_id?: string;
  bed_number?: number;
  bed_code?: string;
  room_id?: string;
  room_number?: string;
  room_code?: string;
  block_code?: string;
  block_name?: string;
  floor?: string;
};

function formatDate(value?: string | null) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatDateTime(value?: string | null) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function getFloorLabel(
  floor?: string | null,
  roomNumber?: string | null
) {
  if (floor) {
    const normalized = floor.toLowerCase();

    if (normalized.includes("ground")) return "Ground Floor";
    if (normalized.includes("first")) return "First Floor";
    if (normalized.includes("second")) return "Second Floor";
    if (normalized.includes("third")) return "Third Floor";

    return floor;
  }

  const room = Number(roomNumber);

  if (Number.isFinite(room)) {
    if (room >= 1 && room <= 10) return "Ground Floor";
    if (room >= 11 && room <= 20) return "First Floor";
    if (room >= 21 && room <= 30) return "Second Floor";
    if (room >= 31 && room <= 40) return "Third Floor";
  }

  return "Not available";
}

function makeReference(
  studentId: string,
  allocation: Allocation
) {
  const allocationId = allocation.allocation_id?.replace(/-/g, "");

  if (allocationId) {
    return `AH-${allocationId.slice(0, 8).toUpperCase()}`;
  }

  return `AH-${studentId.replace(/[^A-Za-z0-9]/g, "").slice(-8).toUpperCase()}`;
}

export default async function StudentAllocationTicketPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: student, error: studentError } = await supabase
    .from("students")
    .select(
      `
        id,
        student_id,
        student_name,
        level,
        programme,
        gender,
        eligible,
        activated_at,
        is_active
      `
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (studentError || !student) {
    redirect("/student/allocation");
  }

  if (!student.is_active || !student.eligible) {
    redirect("/student/allocation");
  }

  const { data: allocationData, error: allocationError } =
    await supabase.rpc("my_allocation");

  if (allocationError) {
    redirect("/student/allocation");
  }

  const allocation = Array.isArray(allocationData)
    ? (allocationData[0] as Allocation | undefined)
    : (allocationData as Allocation | null);

  if (!allocation) {
    redirect("/student/allocation");
  }

  const blockName =
    allocation.block_name ||
    allocation.block_code ||
    "Asogli Hall";

  const blockCode =
    allocation.block_code ||
    blockName;

  const roomNumber =
    allocation.room_number ||
    "Not available";

  const roomCode =
    allocation.room_code ||
    `${blockCode}-${roomNumber}`;

  const bedNumber =
    allocation.bed_number !== undefined &&
    allocation.bed_number !== null
      ? String(allocation.bed_number)
      : "Not available";

  const bedCode =
    allocation.bed_code ||
    `${roomCode}-${bedNumber}`;

  const floor = getFloorLabel(
    allocation.floor,
    roomNumber
  );

  const allocationDate = formatDate(
    allocation.allocated_at
  );

  const allocationDateTime = formatDateTime(
    allocation.allocated_at
  );

  const reference = makeReference(
    student.student_id,
    allocation
  );

  const generatedDate = formatDate(new Date().toISOString());

  return (
    <>
      <style>{`
        @page {
          size: A4 portrait;
          margin: 8mm;
        }

        * {
          box-sizing: border-box;
        }

        html,
        body {
          margin: 0;
          padding: 0;
          background: #f3f4f1;
        }

        body {
          font-family:
            Arial,
            Helvetica,
            sans-serif;
          color: #17221e;
        }

        .ticket-page {
          width: 194mm;
          min-height: 281mm;
          margin: 12px auto;
          background: #ffffff;
          box-shadow:
            0 12px 40px rgba(0, 0, 0, 0.08);
        }

        .ticket-inner {
          padding: 10mm;
        }

        .ticket-section {
          break-inside: avoid;
          page-break-inside: avoid;
        }

        .print-hidden {
          display: block;
        }

        @media print {
          html,
          body {
            width: 210mm;
            min-height: 297mm;
            background: #ffffff !important;
          }

          .ticket-page {
            width: 194mm;
            min-height: 281mm;
            margin: 0 auto;
            box-shadow: none !important;
          }

          .ticket-inner {
            padding: 0;
          }

          .print-hidden {
            display: none !important;
          }

          .ticket-section {
            break-inside: avoid;
            page-break-inside: avoid;
          }
        }
      `}</style>

      <main className="min-h-screen bg-[#f3f4f1] py-6 print:bg-white print:py-0">
        {/* Screen-only controls */}
        <div className="print-hidden mx-auto mb-4 flex w-[194mm] items-center justify-between gap-3">
          <Link
            href="/student/allocation"
            className="inline-flex items-center gap-2 rounded-xl border border-black/10 bg-white px-4 py-2.5 text-sm font-semibold text-[#173f35] shadow-sm transition hover:bg-[#f8f8f5]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to allocation
          </Link>

          <PrintTicketButton />
        </div>

        <section className="ticket-page">
          <div className="ticket-inner">
            {/* HEADER */}
            <header className="ticket-section border-b-2 border-[#173f35] pb-4">
              <div className="flex items-start justify-between gap-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#173f35] text-white">
                    <Building2 className="h-6 w-6" />
                  </div>

                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-[#173f35]/65">
                      University Hall Accommodation
                    </p>

                    <h1 className="mt-0.5 text-[21px] font-black tracking-tight text-[#173f35]">
                      ASOGLI HALL
                    </h1>

                    <p className="mt-0.5 text-[10px] font-medium text-slate-500">
                      Official Student Bed Allocation Ticket
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#e9f2ed] px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider text-[#173f35]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Active Allocation
                  </div>

                  <p className="mt-2 text-[9px] font-semibold text-slate-500">
                    Reference
                  </p>

                  <p className="font-mono text-[11px] font-bold text-[#173f35]">
                    {reference}
                  </p>
                </div>
              </div>
            </header>

            {/* STUDENT + ALLOCATION SUMMARY */}
            <section className="ticket-section mt-4">
              <div className="grid grid-cols-[1.15fr_0.85fr] gap-3">
                {/* Student */}
                <div className="rounded-xl border border-black/10 bg-[#fafbf9] p-3.5">
                  <div className="mb-2.5 flex items-center gap-2">
                    <UserRound className="h-4 w-4 text-[#173f35]" />

                    <h2 className="text-[10px] font-black uppercase tracking-[0.16em] text-[#173f35]">
                      Student Details
                    </h2>
                  </div>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                    <div className="col-span-2">
                      <p className="text-[8px] font-bold uppercase tracking-wider text-slate-400">
                        Full Name
                      </p>

                      <p className="mt-0.5 text-[13px] font-black text-slate-900">
                        {student.student_name}
                      </p>
                    </div>

                    <div>
                      <p className="text-[8px] font-bold uppercase tracking-wider text-slate-400">
                        Student ID
                      </p>

                      <p className="mt-0.5 font-mono text-[10px] font-bold text-slate-800">
                        {student.student_id}
                      </p>
                    </div>

                    <div>
                      <p className="text-[8px] font-bold uppercase tracking-wider text-slate-400">
                        Level
                      </p>

                      <p className="mt-0.5 text-[10px] font-bold text-slate-800">
                        Level {student.level}
                      </p>
                    </div>

                    <div className="col-span-2">
                      <p className="text-[8px] font-bold uppercase tracking-wider text-slate-400">
                        Programme
                      </p>

                      <p className="mt-0.5 text-[10px] font-semibold text-slate-800">
                        {student.programme}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Accommodation */}
                <div className="rounded-xl border-2 border-[#173f35]/15 bg-[#edf5f0] p-3.5">
                  <div className="mb-2.5 flex items-center gap-2">
                    <BedDouble className="h-4 w-4 text-[#173f35]" />

                    <h2 className="text-[10px] font-black uppercase tracking-[0.16em] text-[#173f35]">
                      Your Bed
                    </h2>
                  </div>

                  <p className="text-[25px] font-black tracking-tight text-[#173f35]">
                    {bedCode}
                  </p>

                  <p className="mt-1 text-[9px] font-semibold text-slate-500">
                    Assigned accommodation
                  </p>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-white/80 px-2.5 py-2">
                      <p className="text-[7px] font-bold uppercase tracking-wider text-slate-400">
                        Block
                      </p>
                      <p className="mt-0.5 text-[10px] font-black text-slate-800">
                        {blockName}
                      </p>
                    </div>

                    <div className="rounded-lg bg-white/80 px-2.5 py-2">
                      <p className="text-[7px] font-bold uppercase tracking-wider text-slate-400">
                        Room
                      </p>
                      <p className="mt-0.5 text-[10px] font-black text-slate-800">
                        {roomNumber}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* ACCOMMODATION DETAILS */}
            <section className="ticket-section mt-3">
              <div className="rounded-xl border border-black/10 overflow-hidden">
                <div className="flex items-center justify-between border-b border-black/10 bg-[#173f35] px-3.5 py-2.5">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-white" />

                    <h2 className="text-[10px] font-black uppercase tracking-[0.16em] text-white">
                      Accommodation Details
                    </h2>
                  </div>

                  <span className="text-[9px] font-bold text-white/70">
                    {roomCode}
                  </span>
                </div>

                <div className="grid grid-cols-4">
                  <div className="border-r border-black/10 px-3 py-3">
                    <p className="text-[7px] font-bold uppercase tracking-wider text-slate-400">
                      Hall
                    </p>

                    <p className="mt-1 text-[11px] font-black text-slate-800">
                      Asogli Hall
                    </p>
                  </div>

                  <div className="border-r border-black/10 px-3 py-3">
                    <p className="text-[7px] font-bold uppercase tracking-wider text-slate-400">
                      Block
                    </p>

                    <p className="mt-1 text-[11px] font-black text-slate-800">
                      {blockName}
                    </p>
                  </div>

                  <div className="border-r border-black/10 px-3 py-3">
                    <p className="text-[7px] font-bold uppercase tracking-wider text-slate-400">
                      Floor
                    </p>

                    <p className="mt-1 text-[11px] font-black text-slate-800">
                      {floor}
                    </p>
                  </div>

                  <div className="px-3 py-3">
                    <p className="text-[7px] font-bold uppercase tracking-wider text-slate-400">
                      Bed
                    </p>

                    <p className="mt-1 text-[11px] font-black text-[#173f35]">
                      Bed {bedNumber}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* DATES */}
            <section className="ticket-section mt-3">
              <div className="grid grid-cols-3 gap-3">
                <div className="flex items-center gap-2.5 rounded-xl border border-black/10 bg-white px-3 py-2.5">
                  <CalendarDays className="h-4 w-4 shrink-0 text-[#173f35]" />

                  <div>
                    <p className="text-[7px] font-bold uppercase tracking-wider text-slate-400">
                      Allocation Date
                    </p>

                    <p className="mt-0.5 text-[10px] font-bold text-slate-800">
                      {allocationDate}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-xl border border-black/10 bg-white px-3 py-2.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#173f35]" />

                  <div>
                    <p className="text-[7px] font-bold uppercase tracking-wider text-slate-400">
                      Status
                    </p>

                    <p className="mt-0.5 text-[10px] font-bold text-[#173f35]">
                      Active
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-xl border border-black/10 bg-white px-3 py-2.5">
                  <FileText className="h-4 w-4 shrink-0 text-[#173f35]" />

                  <div>
                    <p className="text-[7px] font-bold uppercase tracking-wider text-slate-400">
                      Record Reference
                    </p>

                    <p className="mt-0.5 font-mono text-[9px] font-bold text-slate-800">
                      {reference}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* IMPORTANT NOTICE */}
            <section className="ticket-section mt-3">
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3">
                <p className="text-[9px] font-black uppercase tracking-[0.14em] text-amber-800">
                  Important Notice
                </p>

                <ul className="mt-1.5 grid grid-cols-2 gap-x-5 gap-y-1 text-[8.5px] leading-[1.45] text-amber-900">
                  <li>
                    • This ticket confirms your current bed allocation.
                  </li>

                  <li>
                    • Keep this ticket for hall administration purposes.
                  </li>

                  <li>
                    • Do not exchange beds without authorization.
                  </li>

                  <li>
                    • Any transfer must be processed through the official system.
                  </li>
                </ul>
              </div>
            </section>

            {/* VERIFICATION */}
            <section className="ticket-section mt-3">
              <div className="rounded-xl border border-[#173f35]/15 bg-[#f4f8f5] p-3.5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex gap-2.5">
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#173f35]" />

                    <div>
                      <h2 className="text-[10px] font-black uppercase tracking-[0.14em] text-[#173f35]">
                        Digital Record
                      </h2>

                      <p className="mt-1 max-w-[125mm] text-[8.5px] leading-[1.5] text-slate-600">
                        This allocation is recorded electronically in the
                        Asogli Hall accommodation system. The system record
                        should be treated as the authoritative accommodation
                        record.
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="text-[7px] font-bold uppercase tracking-wider text-slate-400">
                      Generated
                    </p>

                    <p className="mt-0.5 text-[8px] font-semibold text-slate-700">
                      {generatedDate}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* SIGNATURES */}
            <section className="ticket-section mt-4">
              <div className="grid grid-cols-2 gap-12">
                <div>
                  <div className="h-7 border-b border-slate-400" />

                  <p className="mt-1.5 text-[8px] font-bold uppercase tracking-wider text-slate-500">
                    Student Signature
                  </p>

                  <p className="mt-0.5 text-[8px] text-slate-400">
                    {student.student_name}
                  </p>
                </div>

                <div>
                  <div className="h-7 border-b border-slate-400" />

                  <p className="mt-1.5 text-[8px] font-bold uppercase tracking-wider text-slate-500">
                    Hall Administration
                  </p>

                  <p className="mt-0.5 text-[8px] text-slate-400">
                    Authorized Officer
                  </p>
                </div>
              </div>
            </section>

            {/* FOOTER */}
            <footer className="ticket-section mt-5 border-t border-black/10 pt-3">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-[9px] font-black text-[#173f35]">
                    ASOGLI HALL ACCOMMODATION SYSTEM
                  </p>

                  <p className="mt-0.5 text-[7.5px] text-slate-400">
                    Official electronic accommodation record
                  </p>
                </div>

                <div className="text-right">
                  <p className="font-mono text-[8px] font-bold text-slate-500">
                    {reference}
                  </p>

                  <p className="mt-0.5 text-[7px] text-slate-400">
                    Allocation recorded: {allocationDateTime}
                  </p>
                </div>
              </div>
            </footer>
          </div>
        </section>
      </main>
    </>
  );
}