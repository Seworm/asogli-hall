"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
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

type Confirmation = {
  allocation: Allocation;
  bed: Bed;
} | null;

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

export default function TransferAllocation({
  initialAllocations,
  initialUnallocated: _initialUnallocated,
}: {
  initialAllocations: Allocation[];
  initialUnallocated: UnallocatedStudent[];
}) {
  const router = useRouter();
  const supabase = createClient();

  const [search, setSearch] = useState("");
  const [selectedAllocation, setSelectedAllocation] =
    useState<Allocation | null>(null);

  const [block, setBlock] = useState("");
  const [beds, setBeds] = useState<Bed[]>([]);
  const [selectedBed, setSelectedBed] = useState("");

  const [loadingBeds, setLoadingBeds] = useState(false);
  const [processing, setProcessing] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [confirmation, setConfirmation] =
    useState<Confirmation>(null);

  const filteredAllocations = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) {
      return initialAllocations;
    }

    return initialAllocations.filter((allocation) =>
      [
        allocation.student_number,
        allocation.student_name,
        allocation.block_name,
        allocation.block_code,
        allocation.room_number,
        String(allocation.bed_number),
      ]
        .join(" ")
        .toLowerCase()
        .includes(term)
    );
  }, [initialAllocations, search]);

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

    /*
     * The database is authoritative about availability.
     *
     * We additionally remove the student's current bed from the
     * destination list so the UI can never offer a meaningless
     * transfer back to the same bed.
     */
    const availableBeds = ((data ?? []) as Bed[]).filter(
      (bed) => bed.bed_id !== selectedAllocation?.bed_id
    );

    setBeds(availableBeds);
  }

  function chooseAllocation(allocation: Allocation) {
    setSelectedAllocation(allocation);
    setBlock("");
    setBeds([]);
    setSelectedBed("");
    setMessage("");
    setError("");
  }

  function requestTransfer() {
    if (!selectedAllocation) {
      setError("Select a currently allocated student.");
      return;
    }

    if (!selectedAllocation.gender) {
      setError(
        "This student has no recorded gender. Transfer cannot be safely evaluated."
      );
      return;
    }

    if (!selectedBed) {
      setError("Select a destination bed.");
      return;
    }

    const bed = beds.find(
      (item) => item.bed_id === selectedBed
    );

    if (!bed) {
      setError(
        "The selected destination bed is no longer available. Refresh the list and try again."
      );
      return;
    }

    if (bed.bed_id === selectedAllocation.bed_id) {
      setError(
        "The destination bed is the student's current bed."
      );
      return;
    }

    setError("");
    setMessage("");

    setConfirmation({
      allocation: selectedAllocation,
      bed,
    });
  }

  async function transfer() {
    if (!confirmation) {
      return;
    }

    const { allocation, bed } = confirmation;

    setProcessing(true);
    setMessage("");
    setError("");

    const { data, error: rpcError } = await supabase.rpc(
      "transfer_student",
      {
        p_student_id: allocation.student_id,
        p_new_bed_id: bed.bed_id,
        p_notes: "Transferred by administrator",
      }
    );

    setProcessing(false);
    setConfirmation(null);

    if (rpcError) {
      setError(rpcError.message);
      return;
    }

    /*
     * The canonical RPC returns the newly created allocation.
     * We do not rely on the response to update the UI manually.
     * router.refresh() causes the server page to reload the
     * authoritative allocation state from Supabase.
     */
    void data;

    setMessage(
      `${allocation.student_name} has been transferred successfully to ${bed.block_name}, Room ${bed.room_number}, Bed ${bed.bed_number}.`
    );

    setSelectedAllocation(null);
    setBeds([]);
    setSelectedBed("");
    setBlock("");
    setSearch("");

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
        {/* =========================================================
            FEEDBACK
        ========================================================= */}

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
                  ? "Transfer completed"
                  : "Transfer could not be completed"}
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

        {/* =========================================================
            TRANSFER WORKSPACE
        ========================================================= */}

        <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_12px_40px_rgba(16,24,40,0.06)]">
          <div className="border-b border-slate-200/80 bg-gradient-to-r from-[#173f35] via-[#1d5145] to-[#173f35] px-6 py-7 text-white lg:px-8">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/80">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Administrator transfer
                </div>

                <h2 className="text-2xl font-bold tracking-tight">
                  Transfer an allocated student
                </h2>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-white/70">
                  Select a student with an active allocation, choose
                  a compatible destination bed, then review the move
                  before committing it.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
                  <div className="text-xl font-bold">
                    {initialAllocations.length}
                  </div>

                  <div className="mt-1 text-[11px] uppercase tracking-wide text-white/60">
                    Active
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
                  <div className="text-xl font-bold">
                    {BLOCKS.length}
                  </div>

                  <div className="mt-1 text-[11px] uppercase tracking-wide text-white/60">
                    Blocks
                  </div>
                </div>

                <div className="hidden rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur sm:block">
                  <div className="text-xl font-bold">
                    4
                  </div>

                  <div className="mt-1 text-[11px] uppercase tracking-wide text-white/60">
                    Beds / room
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(360px,0.9fr)]">
            {/* =====================================================
                STUDENT SELECTION
            ===================================================== */}

            <div className="border-b border-slate-200 p-6 lg:border-b-0 lg:border-r lg:p-8">
              <div className="mb-5">
                <div className="flex items-center gap-2">
                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#f8f2df] text-[#173f35]">
                    <Users className="h-4 w-4" />
                  </div>

                  <div>
                    <h3 className="font-bold text-slate-900">
                      Select allocated student
                    </h3>

                    <p className="text-xs text-slate-500">
                      {filteredAllocations.length} student
                      {filteredAllocations.length === 1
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
                  placeholder="Search ID, name, room or bed"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-11 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#173f35] focus:bg-white focus:ring-4 focus:ring-[#173f35]/10"
                />
              </div>

              <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200">
                <div className="max-h-[500px] overflow-y-auto">
                  {filteredAllocations.length === 0 ? (
                    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-100">
                        <Users className="h-5 w-5 text-slate-400" />
                      </div>

                      <div className="mt-4 text-sm font-semibold text-slate-800">
                        No active allocations found
                      </div>

                      <p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">
                        Try another student ID, name, room or bed.
                      </p>
                    </div>
                  ) : (
                    filteredAllocations.map((allocation) => {
                      const selected =
                        selectedAllocation?.allocation_id ===
                        allocation.allocation_id;

                      return (
                        <button
                          key={allocation.allocation_id}
                          type="button"
                          onClick={() =>
                            chooseAllocation(allocation)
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
                            {initials(allocation.student_name)}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-semibold text-slate-900">
                              {allocation.student_name}
                            </div>

                            <div className="mt-1 flex flex-wrap gap-x-2 gap-y-1 text-xs text-slate-500">
                              <span>
                                {allocation.student_number}
                              </span>

                              <span>•</span>

                              <span>
                                {allocation.block_code}{" "}
                                {allocation.room_number}
                              </span>

                              <span>•</span>

                              <span>
                                Bed {allocation.bed_number}
                              </span>
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold capitalize text-emerald-700">
                                {genderLabel(
                                  allocation.gender
                                )}
                              </span>

                              <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">
                                Active allocation
                              </span>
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

            {/* =====================================================
                DESTINATION SELECTION
            ===================================================== */}

            <div className="p-6 lg:p-8">
              <div className="mb-5">
                <div className="flex items-center gap-2">
                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#f8f2df] text-[#173f35]">
                    <ArrowRight className="h-4 w-4" />
                  </div>

                  <div>
                    <h3 className="font-bold text-slate-900">
                      Choose destination
                    </h3>

                    <p className="text-xs text-slate-500">
                      Only compatible available beds are displayed
                    </p>
                  </div>
                </div>
              </div>

              {/* ===================================================
                  CURRENT ALLOCATION
              =================================================== */}

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                  Current accommodation
                </div>

                {selectedAllocation ? (
                  <div className="flex items-center gap-3">
                    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#173f35] text-sm font-bold text-white">
                      {initials(
                        selectedAllocation.student_name
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold text-slate-900">
                        {selectedAllocation.student_name}
                      </div>

                      <div className="mt-1 text-xs text-slate-500">
                        {selectedAllocation.student_number}
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm">
                          <MapPin className="h-3 w-3 text-slate-400" />
                          {selectedAllocation.block_name}
                        </span>

                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm">
                          <BedDouble className="h-3 w-3 text-slate-400" />
                          Room {selectedAllocation.room_number}
                        </span>

                        <span className="rounded-lg bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 shadow-sm">
                          Bed {selectedAllocation.bed_number}
                        </span>
                      </div>
                    </div>

                    <div className="hidden rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-bold text-emerald-700 sm:block">
                      {genderLabel(selectedAllocation.gender)}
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
                        Select an active allocation from the list.
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* ===================================================
                  TRANSFER ARROW
              =================================================== */}

              <div className="my-4 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200" />

                <div className="grid h-8 w-8 place-items-center rounded-full border border-slate-200 bg-white text-slate-400 shadow-sm">
                  <ArrowRight className="h-3.5 w-3.5" />
                </div>

                <div className="h-px flex-1 bg-slate-200" />
              </div>

              {/* ===================================================
                  BLOCK SELECTION
              =================================================== */}

              <label className="block text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
                Destination block
              </label>

              <div className="mt-2 grid grid-cols-2 gap-2">
                {BLOCKS.map((item) => {
                  const active = block === item.code;

                  return (
                    <button
                      key={item.code}
                      type="button"
                      disabled={
                        !selectedAllocation?.gender ||
                        loadingBeds ||
                        processing
                      }
                      onClick={() =>
                        loadBeds(
                          item.code,
                          selectedAllocation?.gender ===
                            "male" ||
                            selectedAllocation?.gender ===
                              "female"
                            ? selectedAllocation.gender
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

              {/* ===================================================
                  BED SELECTION
              =================================================== */}

              <label className="mt-6 block text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
                Destination bed
              </label>

              <div className="mt-2">
                <select
                  value={selectedBed}
                  disabled={
                    !block ||
                    loadingBeds ||
                    beds.length === 0 ||
                    processing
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
                      ? block
                        ? "No compatible beds available"
                        : "Select a destination block first"
                      : "Select a destination bed"}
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

              {/* ===================================================
                  DESTINATION PREVIEW
              =================================================== */}

              {selectedBedDetails && (
                <div className="mt-4 rounded-2xl border border-[#c8a951]/30 bg-[#f8f2df]/50 p-4">
                  <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    New accommodation
                  </div>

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

                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  </div>
                </div>
              )}

              {/* ===================================================
                  REVIEW BUTTON
              =================================================== */}

              <button
                type="button"
                disabled={
                  processing ||
                  !selectedAllocation ||
                  !selectedAllocation.gender ||
                  !selectedBed
                }
                onClick={requestTransfer}
                className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#173f35] px-5 text-sm font-bold text-white shadow-[0_8px_20px_rgba(23,63,53,0.18)] transition hover:bg-[#12352d] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowRight className="h-4 w-4" />
                Review transfer
                <ChevronRight className="h-4 w-4" />
              </button>

              <div className="mt-4 flex items-start gap-2 text-[11px] leading-5 text-slate-400">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />

                <span>
                  The database performs the final availability,
                  gender, reservation, room-status and
                  duplicate-allocation checks before the transfer
                  is committed.
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* =========================================================
            TRANSFER PRINCIPLES
        ========================================================= */}

        <section className="rounded-3xl border border-slate-200/80 bg-slate-50/70 p-6 lg:p-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-start">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600">
              <ShieldCheck className="h-5 w-5" />
            </div>

            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900">
                Transfer integrity
              </h3>

              <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-500">
                A transfer does not erase the student's previous
                accommodation record. The canonical database
                operation closes the old allocation as{" "}
                <span className="font-semibold text-slate-700">
                  transferred
                </span>
                , releases the old bed, creates the new active
                allocation and occupies the destination bed.
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    Previous
                  </div>

                  <div className="mt-1 text-xs font-semibold text-slate-700">
                    Allocation preserved
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    Current
                  </div>

                  <div className="mt-1 text-xs font-semibold text-slate-700">
                    New allocation active
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    Audit
                  </div>

                  <div className="mt-1 text-xs font-semibold text-slate-700">
                    Transfer recorded
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* ===========================================================
          TRANSFER CONFIRMATION MODAL
      =========================================================== */}

      {confirmation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="transfer-confirmation-title"
            className="w-full max-w-lg overflow-hidden rounded-3xl border border-white/60 bg-white shadow-[0_30px_80px_rgba(15,23,42,0.25)]"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-600">
                  <ArrowRight className="h-5 w-5" />
                </div>

                <div>
                  <h3
                    id="transfer-confirmation-title"
                    className="font-bold text-slate-900"
                  >
                    Confirm transfer
                  </h3>

                  <p className="mt-0.5 text-xs text-slate-500">
                    Review the move before committing it.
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
              {/* =================================================
                  STUDENT
              ================================================= */}

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                  Student
                </div>

                <div className="mt-3 flex items-center gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#173f35] text-sm font-bold text-white">
                    {initials(
                      confirmation.allocation.student_name
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-slate-900">
                      {confirmation.allocation.student_name}
                    </div>

                    <div className="mt-1 text-xs text-slate-500">
                      {confirmation.allocation.student_number} ·{" "}
                      {genderLabel(
                        confirmation.allocation.gender
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* =================================================
                  CURRENT → NEW
              ================================================= */}

              <div className="my-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    Current
                  </div>

                  <div className="mt-2 text-sm font-bold text-slate-900">
                    {confirmation.allocation.block_name}
                  </div>

                  <div className="mt-1 text-xs text-slate-500">
                    Room {confirmation.allocation.room_number}
                  </div>

                  <div className="mt-1 text-xs font-semibold text-slate-600">
                    Bed {confirmation.allocation.bed_number}
                  </div>
                </div>

                <div className="grid h-9 w-9 place-items-center rounded-full bg-[#173f35] text-white">
                  <ArrowRight className="h-4 w-4" />
                </div>

                <div className="rounded-2xl border border-[#c8a951]/30 bg-[#f8f2df]/60 p-4">
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    Destination
                  </div>

                  <div className="mt-2 text-sm font-bold text-slate-900">
                    {confirmation.bed.block_name}
                  </div>

                  <div className="mt-1 text-xs text-slate-500">
                    Room {confirmation.bed.room_number}
                  </div>

                  <div className="mt-1 text-xs font-semibold text-slate-600">
                    Bed {confirmation.bed.bed_number}
                  </div>
                </div>
              </div>

              {/* =================================================
                  WARNING / INTEGRITY NOTICE
              ================================================= */}

              <div className="flex gap-3 rounded-xl bg-emerald-50 p-3 text-xs leading-5 text-emerald-700">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />

                <span>
                  The transfer is performed atomically by the
                  database. The current allocation will be marked
                  as transferred, its bed released, and the
                  destination allocation activated only if all
                  final integrity checks pass.
                </span>
              </div>

              <div className="mt-3 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />

                <span>
                  This action changes the student's accommodation
                  and is recorded in the audit trail.
                </span>
              </div>
            </div>

            {/* =====================================================
                MODAL ACTIONS
            ===================================================== */}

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
                onClick={transfer}
                className="flex-1 rounded-xl bg-[#173f35] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#12352d] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {processing ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Processing
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    <Check className="h-4 w-4" />
                    Confirm transfer
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}