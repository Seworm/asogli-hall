"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BedDouble,
  Check,
  CheckCircle2,
  ChevronRight,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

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
  status: string;
};

type UnallocatedStudent = {
  id: string;
  student_id: string;
  student_name: string;
  level: string;
  programme: string;
  gender: string | null;
  email: string | null;
  activated: boolean;
};

type Bed = {
  bed_id: string;
  room_id: string;
  block_code: string;
  block_name: string;
  room_number: string;
  bed_number: number;
  room_gender_rule: "any" | "male_only" | "female_only";
  capacity: number;
};

type Confirmation =
  | {
      type: "allocate";
      student: UnallocatedStudent;
      bed: Bed;
    }
  | {
      type: "cancel";
      allocationId: string;
      studentId: string;
      studentName: string;
    }
  | null;

const BLOCKS = [
  { code: "DOME", name: "Dome" },
  { code: "AHOE", name: "Ahoe" },
  { code: "HLIHA", name: "Hliha" },
  { code: "BANKOE", name: "Bankoe" },
];

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(date));
}

function floorFromRoom(roomNumber: string) {
  const number = Number(roomNumber);

  if (number >= 1 && number <= 10) return "Ground floor";
  if (number >= 11 && number <= 20) return "First floor";
  if (number >= 21 && number <= 30) return "Second floor";
  if (number >= 31 && number <= 40) return "Third floor";

  return "Floor unavailable";
}

function genderLabel(gender: string | null) {
  if (!gender) return "Not recorded";

  return gender.charAt(0).toUpperCase() + gender.slice(1);
}

function genderRuleLabel(rule: Bed["room_gender_rule"]) {
  if (rule === "male_only") return "Male only";
  if (rule === "female_only") return "Female only";

  return "Mixed";
}

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export default function AllocationControlPanel({
  initialAllocations,
  initialUnallocated,
}: {
  initialAllocations: Allocation[];
  initialUnallocated: UnallocatedStudent[];
}) {
  const router = useRouter();
  const supabase = createClient();

  const [search, setSearch] = useState("");
  const [selectedStudent, setSelectedStudent] =
    useState<UnallocatedStudent | null>(null);

  const [block, setBlock] = useState("");
  const [beds, setBeds] = useState<Bed[]>([]);
  const [selectedBed, setSelectedBed] = useState("");

  const [loadingBeds, setLoadingBeds] = useState(false);
  const [processing, setProcessing] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [confirmation, setConfirmation] =
    useState<Confirmation>(null);

  const filteredUnallocated = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) {
      return initialUnallocated;
    }

    return initialUnallocated.filter((student) =>
      [
        student.student_id,
        student.student_name,
        student.programme,
        student.level,
      ]
        .join(" ")
        .toLowerCase()
        .includes(term)
    );
  }, [initialUnallocated, search]);

  const selectedBedDetails = useMemo(
    () =>
      beds.find((bed) => bed.bed_id === selectedBed) ?? null,
    [beds, selectedBed]
  );

  async function loadBeds(
    nextBlock: string,
    gender: "male" | "female" | null
  ) {
    setBlock(nextBlock);
    setBeds([]);
    setSelectedBed("");
    setError("");
    setMessage("");

    if (!nextBlock || !gender) {
      return;
    }

    setLoadingBeds(true);

    const { data, error: rpcError } = await supabase.rpc(
      "available_beds",
      {
        p_block_code: nextBlock,
        p_gender: gender,
      }
    );

    setLoadingBeds(false);

    if (rpcError) {
      setError(rpcError.message);
      return;
    }

    setBeds((data ?? []) as Bed[]);
  }

  function chooseStudent(student: UnallocatedStudent) {
    setSelectedStudent(student);
    setBlock("");
    setBeds([]);
    setSelectedBed("");
    setMessage("");
    setError("");
  }

  function requestAllocation() {
    if (!selectedStudent) {
      setError("Select a student.");
      return;
    }

    if (!selectedStudent.gender) {
      setError(
        "This student has no recorded gender. Set gender before allocation."
      );
      return;
    }

    if (!selectedStudent.activated) {
      setError(
        "This student has not completed account activation."
      );
      return;
    }

    if (!selectedBed) {
      setError("Select a bed.");
      return;
    }

    const bed = beds.find(
      (item) => item.bed_id === selectedBed
    );

    if (!bed) {
      setError(
        "The selected bed is no longer available. Refresh the list and try again."
      );
      return;
    }

    setError("");
    setMessage("");

    setConfirmation({
      type: "allocate",
      student: selectedStudent,
      bed,
    });
  }

  async function allocate() {
    if (
      !confirmation ||
      confirmation.type !== "allocate"
    ) {
      return;
    }

    const { student, bed } = confirmation;

    setProcessing(true);
    setMessage("");
    setError("");

    const { error: rpcError } = await supabase.rpc(
      "allocate_student_bed",
      {
        p_student_id: student.id,
        p_bed_id: bed.bed_id,
        p_notes: "Admin allocation",
      }
    );

    setProcessing(false);
    setConfirmation(null);

    if (rpcError) {
      setError(rpcError.message);
      return;
    }

    setMessage(
      `${student.student_name} has been allocated successfully.`
    );

    setSelectedStudent(null);
    setBeds([]);
    setSelectedBed("");
    setBlock("");
    setSearch("");

    router.refresh();
  }

  function requestCancellation(
    allocationId: string,
    studentId: string,
    studentName: string
  ) {
    if (processing) {
      return;
    }

    setError("");
    setMessage("");

    setConfirmation({
      type: "cancel",
      allocationId,
      studentId,
      studentName,
    });
  }

  async function cancelAllocation() {
    if (
      !confirmation ||
      confirmation.type !== "cancel"
    ) {
      return;
    }

    const {
      studentId,
      studentName,
    } = confirmation;

    setProcessing(true);
    setMessage("");
    setError("");

    const { error: rpcError } = await supabase.rpc(
      "cancel_student_allocation",
      {
        p_student_id: studentId,
        p_reason: "Cancelled by administrator",
      }
    );

    setProcessing(false);
    setConfirmation(null);

    if (rpcError) {
      setError(rpcError.message);
      return;
    }

    setMessage(
      `Allocation for ${studentName} was cancelled.`
    );

    router.refresh();
  }

  function closeConfirmation() {
    if (!processing) {
      setConfirmation(null);
    }
  }

  return (
    <>
      <div className="space-y-8">
        {/* Feedback */}
        {(message || error) && (
          <div
            className={[
              "flex items-start gap-3 rounded-2xl border p-4 shadow-sm",
              message
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-800",
            ].join(" ")}
          >
            {message ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            ) : (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            )}

            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">
                {message
                  ? "Allocation updated"
                  : "Action could not be completed"}
              </div>

              <div className="mt-1 text-sm opacity-90">
                {message || error}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setMessage("");
                setError("");
              }}
              className="rounded-lg p-1 opacity-60 transition hover:bg-black/5 hover:opacity-100"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Allocation workspace */}
        <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_12px_40px_rgba(16,24,40,0.06)]">
          <div className="border-b border-slate-200/80 bg-gradient-to-r from-[#173f35] via-[#1d5145] to-[#173f35] px-6 py-7 text-white lg:px-8">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/80">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Administrator allocation
                </div>

                <h2 className="text-2xl font-bold tracking-tight">
                  Assign a student to a bed
                </h2>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-white/70">
                  Select an eligible student, choose a compatible
                  block, then assign an available bed. Final
                  validation is performed by the database.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
                  <div className="text-xl font-bold">
                    {initialUnallocated.length}
                  </div>

                  <div className="mt-1 text-[11px] uppercase tracking-wide text-white/60">
                    Unallocated
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
                  <div className="text-xl font-bold">
                    {initialAllocations.length}
                  </div>

                  <div className="mt-1 text-[11px] uppercase tracking-wide text-white/60">
                    Allocated
                  </div>
                </div>

                <div className="hidden rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur sm:block">
                  <div className="text-xl font-bold">
                    4
                  </div>

                  <div className="mt-1 text-[11px] uppercase tracking-wide text-white/60">
                    Blocks
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(360px,0.9fr)]">
            {/* Student selection */}
            <div className="border-b border-slate-200 p-6 lg:border-b-0 lg:border-r lg:p-8">
              <div className="mb-5">
                <div className="flex items-center gap-2">
                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#f8f2df] text-[#173f35]">
                    <Users className="h-4 w-4" />
                  </div>

                  <div>
                    <h3 className="font-bold text-slate-900">
                      Select student
                    </h3>

                    <p className="text-xs text-slate-500">
                      {filteredUnallocated.length} student
                      {filteredUnallocated.length === 1
                        ? ""
                        : "s"}{" "}
                      shown
                    </p>
                  </div>
                </div>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                <input
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  placeholder="Search ID, name, programme or level"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-11 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#173f35] focus:bg-white focus:ring-4 focus:ring-[#173f35]/10"
                />
              </div>

              <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200">
                <div className="max-h-[430px] overflow-y-auto">
                  {filteredUnallocated.length === 0 ? (
                    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-100">
                        <Users className="h-5 w-5 text-slate-400" />
                      </div>

                      <div className="mt-4 text-sm font-semibold text-slate-800">
                        No students found
                      </div>

                      <p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">
                        Try another student ID, name, programme or
                        level.
                      </p>
                    </div>
                  ) : (
                    filteredUnallocated.map((student) => {
                      const selected =
                        selectedStudent?.id === student.id;

                      return (
                        <button
                          key={student.id}
                          type="button"
                          onClick={() =>
                            chooseStudent(student)
                          }
                          className={[
                            "group flex w-full items-center gap-4 border-b border-slate-100 p-4 text-left transition last:border-b-0",
                            selected
                              ? "bg-[#173f35]/[0.055]"
                              : "hover:bg-slate-50",
                          ].join(" ")}
                        >
                          <div
                            className={[
                              "grid h-11 w-11 shrink-0 place-items-center rounded-xl text-sm font-bold transition",
                              selected
                                ? "bg-[#173f35] text-white"
                                : "bg-slate-100 text-slate-600 group-hover:bg-[#f8f2df] group-hover:text-[#173f35]",
                            ].join(" ")}
                          >
                            {initials(student.student_name)}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-semibold text-slate-900">
                              {student.student_name}
                            </div>

                            <div className="mt-1 flex flex-wrap gap-x-2 gap-y-1 text-xs text-slate-500">
                              <span>
                                {student.student_id}
                              </span>

                              <span>•</span>

                              <span>
                                Level {student.level}
                              </span>
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">
                                {student.programme}
                              </span>

                              <span
                                className={[
                                  "rounded-full px-2 py-1 text-[10px] font-semibold",
                                  student.gender
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-amber-50 text-amber-700",
                                ].join(" ")}
                              >
                                {genderLabel(student.gender)}
                              </span>

                              {!student.activated && (
                                <span className="rounded-full bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-700">
                                  Not activated
                                </span>
                              )}
                            </div>
                          </div>

                          <ChevronRight
                            className={[
                              "h-4 w-4 shrink-0 transition",
                              selected
                                ? "text-[#173f35]"
                                : "text-slate-300 group-hover:text-slate-500",
                            ].join(" ")}
                          />
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Bed assignment */}
            <div className="p-6 lg:p-8">
              <div className="mb-5">
                <div className="flex items-center gap-2">
                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#f8f2df] text-[#173f35]">
                    <BedDouble className="h-4 w-4" />
                  </div>

                  <div>
                    <h3 className="font-bold text-slate-900">
                      Choose accommodation
                    </h3>

                    <p className="text-xs text-slate-500">
                      Only compatible available beds are displayed
                    </p>
                  </div>
                </div>
              </div>

              {/* Selected student */}
              <div
                className={[
                  "rounded-2xl border p-4 transition",
                  selectedStudent
                    ? "border-[#173f35]/15 bg-[#173f35]/[0.035]"
                    : "border-slate-200 bg-slate-50",
                ].join(" ")}
              >
                {selectedStudent ? (
                  <div className="flex items-center gap-3">
                    <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#173f35] text-sm font-bold text-white">
                      {initials(
                        selectedStudent.student_name
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold text-slate-900">
                        {selectedStudent.student_name}
                      </div>

                      <div className="mt-1 text-xs text-slate-500">
                        {selectedStudent.student_id} · Level{" "}
                        {selectedStudent.level}
                      </div>
                    </div>

                    <div className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
                      {genderLabel(
                        selectedStudent.gender
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <div className="grid h-11 w-11 place-items-center rounded-xl bg-white text-slate-400 shadow-sm">
                      <UserRound className="h-5 w-5" />
                    </div>

                    <div>
                      <div className="text-sm font-semibold text-slate-700">
                        No student selected
                      </div>

                      <div className="mt-1 text-xs text-slate-500">
                        Select a student from the list first.
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {!selectedStudent?.gender &&
                selectedStudent && (
                  <div className="mt-4 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-800">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />

                    <div className="text-xs leading-5">
                      <div className="font-bold">
                        Gender required
                      </div>

                      <div className="mt-1">
                        This student must have a recorded gender
                        before accommodation can be assigned.
                      </div>
                    </div>
                  </div>
                )}

              {selectedStudent &&
                selectedStudent.gender &&
                !selectedStudent.activated && (
                  <div className="mt-4 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-800">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />

                    <div className="text-xs leading-5">
                      <div className="font-bold">
                        Activation required
                      </div>

                      <div className="mt-1">
                        This student must complete account activation
                        before accommodation can be assigned.
                      </div>
                    </div>
                  </div>
                )}

              {/* Block */}
              <label className="mt-6 block text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
                Accommodation block
              </label>

              <div className="mt-2 grid grid-cols-2 gap-2">
                {BLOCKS.map((item) => {
                  const active = block === item.code;

                  return (
                    <button
                      key={item.code}
                      type="button"
                      disabled={
                        !selectedStudent?.gender ||
                        !selectedStudent?.activated ||
                        loadingBeds
                      }
                      onClick={() =>
                        loadBeds(
                          item.code,
                          selectedStudent?.gender ===
                            "male" ||
                            selectedStudent?.gender ===
                              "female"
                            ? selectedStudent.gender
                            : null
                        )
                      }
                      className={[
                        "rounded-xl border px-4 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-45",
                        active
                          ? "border-[#173f35] bg-[#173f35] text-white shadow-md"
                          : "border-slate-200 bg-white text-slate-700 hover:border-[#173f35]/40 hover:bg-slate-50",
                      ].join(" ")}
                    >
                      <div className="text-sm font-bold">
                        {item.name}
                      </div>

                      <div
                        className={[
                          "mt-1 text-[10px] uppercase tracking-wider",
                          active
                            ? "text-white/60"
                            : "text-slate-400",
                        ].join(" ")}
                      >
                        {item.code}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Beds */}
              <label className="mt-6 block text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
                Available bed
              </label>

              <div className="mt-2">
                <select
                  value={selectedBed}
                  disabled={
                    !block ||
                    loadingBeds ||
                    beds.length === 0
                  }
                  onChange={(event) =>
                    setSelectedBed(event.target.value)
                  }
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 text-sm outline-none transition focus:border-[#173f35] focus:bg-white focus:ring-4 focus:ring-[#173f35]/10 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <option value="">
                    {loadingBeds
                      ? "Loading compatible beds..."
                      : beds.length === 0
                      ? "No available beds"
                      : "Select a bed"}
                  </option>

                  {beds.map((bed) => (
                    <option
                      key={bed.bed_id}
                      value={bed.bed_id}
                    >
                      {bed.block_code}-{bed.room_number} · Bed{" "}
                      {bed.bed_number} ·{" "}
                      {genderRuleLabel(
                        bed.room_gender_rule
                      )}
                    </option>
                  ))}
                </select>
              </div>

              {/* Selected bed preview */}
              {selectedBedDetails && (
                <div className="mt-4 rounded-2xl border border-[#c8a951]/30 bg-[#f8f2df]/50 p-4">
                  <div className="flex items-center gap-3">
                    <div className="grid h-10 w-10 place-items-center rounded-xl bg-white text-[#173f35] shadow-sm">
                      <BedDouble className="h-5 w-5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-slate-900">
                        {selectedBedDetails.block_name} · Room{" "}
                        {selectedBedDetails.room_number}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        <span>
                          Bed {selectedBedDetails.bed_number}
                        </span>

                        <span>•</span>

                        <span>
                          {floorFromRoom(
                            selectedBedDetails.room_number
                          )}
                        </span>

                        <span>•</span>

                        <span>
                          {genderRuleLabel(
                            selectedBedDetails.room_gender_rule
                          )}
                        </span>
                      </div>
                    </div>

                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={
                  processing ||
                  !selectedStudent ||
                  !selectedStudent.gender ||
                  !selectedStudent.activated ||
                  !selectedBed
                }
                onClick={requestAllocation}
                className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#173f35] px-5 text-sm font-bold text-white shadow-[0_8px_20px_rgba(23,63,53,0.18)] transition hover:bg-[#12352d] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <BedDouble className="h-4 w-4" />
                Review allocation
                <ChevronRight className="h-4 w-4" />
              </button>

              <div className="mt-4 flex items-start gap-2 text-[11px] leading-5 text-slate-400">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />

                <span>
                  Gender restrictions, room status, bed status,
                  reservations and duplicate allocations are enforced
                  by the database.
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Active allocations */}
        <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_12px_40px_rgba(16,24,40,0.05)]">
          <div className="flex flex-col gap-4 border-b border-slate-200/80 px-6 py-6 sm:flex-row sm:items-center sm:justify-between lg:px-8">
            <div>
              <div className="flex items-center gap-2">
                <div className="grid h-9 w-9 place-items-center rounded-xl bg-slate-100 text-slate-700">
                  <MapPin className="h-4 w-4" />
                </div>

                <div>
                  <h3 className="font-bold text-slate-900">
                    Active allocations
                  </h3>

                  <p className="mt-1 text-xs text-slate-500">
                    Current student-to-bed assignments
                  </p>
                </div>
              </div>
            </div>

            <div className="inline-flex w-fit items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {initialAllocations.length} active
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/80 text-[10px] uppercase tracking-[0.14em] text-slate-500">
                <tr>
                  <th className="px-6 py-4 font-bold">
                    Student
                  </th>

                  <th className="px-6 py-4 font-bold">
                    Gender
                  </th>

                  <th className="px-6 py-4 font-bold">
                    Location
                  </th>

                  <th className="px-6 py-4 font-bold">
                    Bed
                  </th>

                  <th className="px-6 py-4 font-bold">
                    Allocated
                  </th>

                  <th className="px-6 py-4 text-right font-bold">
                    Action
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {initialAllocations.map((allocation) => (
                  <tr
                    key={allocation.allocation_id}
                    className="group transition hover:bg-slate-50/70"
                  >
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-3">
                        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#173f35]/10 text-xs font-bold text-[#173f35]">
                          {initials(
                            allocation.student_name
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="truncate font-bold text-slate-900">
                            {allocation.student_name}
                          </div>

                          <div className="mt-1 text-xs text-slate-500">
                            {allocation.student_number}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-5">
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold capitalize text-slate-600">
                        {allocation.gender ?? "Unknown"}
                      </span>
                    </td>

                    <td className="px-6 py-5">
                      <div className="font-semibold text-slate-800">
                        {allocation.block_name}
                      </div>

                      <div className="mt-1 text-xs text-slate-500">
                        Room {allocation.room_number}
                      </div>
                    </td>

                    <td className="px-6 py-5">
                      <div className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2">
                        <BedDouble className="h-3.5 w-3.5 text-slate-500" />

                        <span className="font-bold text-slate-700">
                          Bed {allocation.bed_number}
                        </span>
                      </div>
                    </td>

                    <td className="px-6 py-5 text-xs text-slate-500">
                      {formatDate(
                        allocation.allocated_at
                      )}
                    </td>

                    <td className="px-6 py-5 text-right">
                      <button
                        type="button"
                        disabled={processing}
                        onClick={() =>
                          requestCancellation(
                            allocation.allocation_id,
                            allocation.student_id,
                            allocation.student_name
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Cancel
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}

                {initialAllocations.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-16 text-center"
                    >
                      <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100">
                        <BedDouble className="h-5 w-5 text-slate-400" />
                      </div>

                      <div className="mt-4 text-sm font-bold text-slate-700">
                        No active allocations
                      </div>

                      <p className="mt-1 text-xs text-slate-500">
                        Student accommodation assignments will
                        appear here.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Confirmation modal */}
      {confirmation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md overflow-hidden rounded-3xl border border-white/60 bg-white shadow-[0_30px_80px_rgba(15,23,42,0.25)]"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
              <div className="flex items-center gap-3">
                <div
                  className={[
                    "grid h-10 w-10 place-items-center rounded-xl",
                    confirmation.type === "allocate"
                      ? "bg-[#f8f2df] text-[#173f35]"
                      : "bg-red-50 text-red-600",
                  ].join(" ")}
                >
                  {confirmation.type === "allocate" ? (
                    <BedDouble className="h-5 w-5" />
                  ) : (
                    <AlertTriangle className="h-5 w-5" />
                  )}
                </div>

                <div>
                  <h3 className="font-bold text-slate-900">
                    {confirmation.type === "allocate"
                      ? "Confirm allocation"
                      : "Cancel allocation"}
                  </h3>

                  <p className="mt-0.5 text-xs text-slate-500">
                    {confirmation.type === "allocate"
                      ? "Review the assignment before committing."
                      : "This will release the assigned bed."}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={processing}
                onClick={closeConfirmation}
                className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6">
              {confirmation.type === "allocate" ? (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                      Student
                    </div>

                    <div className="mt-2 flex items-center gap-3">
                      <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#173f35] text-xs font-bold text-white">
                        {initials(
                          confirmation.student.student_name
                        )}
                      </div>

                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {confirmation.student.student_name}
                        </div>

                        <div className="mt-1 text-xs text-slate-500">
                          {confirmation.student.student_id} ·{" "}
                          {genderLabel(
                            confirmation.student.gender
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-center text-slate-300">
                    <ChevronRight className="h-5 w-5" />
                  </div>

                  <div className="rounded-2xl border border-[#c8a951]/30 bg-[#f8f2df]/50 p-4">
                    <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                      Accommodation
                    </div>

                    <div className="mt-2">
                      <div className="text-base font-bold text-slate-900">
                        {confirmation.bed.block_name} · Room{" "}
                        {confirmation.bed.room_number}
                      </div>

                      <div className="mt-1 flex flex-wrap gap-x-2 gap-y-1 text-xs text-slate-500">
                        <span>
                          Bed {confirmation.bed.bed_number}
                        </span>

                        <span>•</span>

                        <span>
                          {floorFromRoom(
                            confirmation.bed.room_number
                          )}
                        </span>

                        <span>•</span>

                        <span>
                          {genderRuleLabel(
                            confirmation.bed.room_gender_rule
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2 rounded-xl bg-emerald-50 p-3 text-xs leading-5 text-emerald-700">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />

                    <span>
                      The database will perform the final
                      availability, gender, reservation and
                      duplicate-allocation checks.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
                    <div className="text-sm font-bold text-red-900">
                      Release this allocation?
                    </div>

                    <p className="mt-2 text-sm leading-6 text-red-700">
                      The allocation for{" "}
                      <span className="font-bold">
                        {confirmation.studentName}
                      </span>{" "}
                      will be cancelled and the associated bed will
                      be released.
                    </p>
                  </div>

                  <div className="flex gap-2 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />

                    This action changes the accommodation record
                    and is recorded in the audit trail.
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-5">
              <button
                type="button"
                disabled={processing}
                onClick={closeConfirmation}
                className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
              >
                Go back
              </button>

              <button
                type="button"
                disabled={processing}
                onClick={
                  confirmation.type === "allocate"
                    ? allocate
                    : cancelAllocation
                }
                className={[
                  "flex-1 rounded-xl px-4 py-3 text-sm font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-50",
                  confirmation.type === "allocate"
                    ? "bg-[#173f35] hover:bg-[#12352d]"
                    : "bg-red-600 hover:bg-red-700",
                ].join(" ")}
              >
                {processing ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Processing
                  </span>
                ) : confirmation.type === "allocate" ? (
                  <span className="flex items-center justify-center gap-2">
                    <Check className="h-4 w-4" />
                    Confirm allocation
                  </span>
                ) : (
                  "Cancel allocation"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
