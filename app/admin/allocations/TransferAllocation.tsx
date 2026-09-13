"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BedDouble,
  Check,
  CheckCircle2,
  ChevronRight,
  Loader2,
  MapPin,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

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

type Bed = {
  bed_id: string;
  room_id: string;
  block_code: string;
  block_name: string;
  room_number: string;
  bed_number: number;
  room_gender_rule:
    | "any"
    | "male_only"
    | "female_only";
  capacity: number;
};

const BLOCKS = [
  { code: "DOME", name: "Dome" },
  { code: "AHOE", name: "Ahoe" },
  { code: "HLIHA", name: "Hliha" },
  { code: "BANKOE", name: "Bankoe" },
];

function floorFromRoom(roomNumber: string) {
  const number = Number(roomNumber);

  if (number >= 1 && number <= 10) return "Ground floor";
  if (number >= 11 && number <= 20) return "First floor";
  if (number >= 21 && number <= 30) return "Second floor";
  if (number >= 31 && number <= 40) return "Third floor";

  return "Unknown floor";
}

export default function TransferAllocation({
  allocations,
}: {
  allocations: Allocation[];
}) {
  const router = useRouter();
  const supabase = createClient();

  const [selected, setSelected] =
    useState<Allocation | null>(null);

  const [block, setBlock] = useState("");
  const [beds, setBeds] = useState<Bed[]>([]);
  const [selectedBed, setSelectedBed] = useState("");

  const [loadingBeds, setLoadingBeds] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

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

    try {
      const { data, error: rpcError } =
        await supabase.rpc("available_beds", {
          p_block_code: nextBlock,
          p_gender: gender,
        });

      if (rpcError) {
        setError(
          rpcError.message ||
            "Unable to load available beds."
        );
        return;
      }

      setBeds((data ?? []) as Bed[]);
    } catch {
      setError(
        "Unable to load available beds. Please try again."
      );
    } finally {
      setLoadingBeds(false);
    }
  }

  function selectAllocation(allocation: Allocation) {
    setSelected(allocation);
    setBlock("");
    setBeds([]);
    setSelectedBed("");
    setMessage("");
    setError("");
    setConfirming(false);
  }

  function validateTransfer() {
    if (!selected) {
      setError("Select an allocation.");
      return false;
    }

    if (!selectedBed) {
      setError("Select the new bed.");
      return false;
    }

    if (selectedBed === selected.bed_id) {
      setError(
        "The new bed must be different from the current bed."
      );
      return false;
    }

    return true;
  }

  function openTransferConfirmation() {
    if (!validateTransfer()) {
      return;
    }

    setError("");
    setMessage("");
    setConfirming(true);
  }

  async function transfer() {
    if (!validateTransfer()) {
      return;
    }

    if (!selected) {
      return;
    }

    setConfirming(false);
    setTransferring(true);
    setMessage("");
    setError("");

    try {
      const { error: rpcError } =
        await supabase.rpc("transfer_allocation", {
          p_allocation_id: selected.allocation_id,
          p_new_bed_id: selectedBed,
          p_notes: "Admin transfer",
        });

      if (rpcError) {
        setError(
          rpcError.message ||
            "The allocation could not be transferred."
        );
        return;
      }

      setMessage(
        `${selected.student_name} was transferred successfully.`
      );

      setSelected(null);
      setBlock("");
      setBeds([]);
      setSelectedBed("");

      router.refresh();
    } catch {
      setError(
        "Unable to complete the transfer. Please try again."
      );
    } finally {
      setTransferring(false);
    }
  }

  const selectedNewBed =
    beds.find((bed) => bed.bed_id === selectedBed) ?? null;

  return (
    <>
      <section className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-[0_12px_45px_rgba(16,24,40,0.06)]">
        {/* Header */}
        <div className="relative overflow-hidden border-b border-slate-100 bg-[#173f35] px-6 py-7 text-white sm:px-8">
          <div className="absolute -right-16 -top-20 h-48 w-48 rounded-full bg-[#c8a951]/10" />

          <div className="absolute -bottom-20 left-1/3 h-36 w-36 rounded-full bg-white/5" />

          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <div className="grid h-9 w-9 place-items-center rounded-xl bg-white/10">
                  <ArrowRight className="h-4 w-4 text-[#d9bd6c]" />
                </div>

                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
                  Accommodation management
                </span>
              </div>

              <h3 className="mt-4 text-2xl font-black tracking-tight">
                Transfer allocation
              </h3>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-white/60">
                Move a student from their current bed to
                another compatible available bed.
              </p>
            </div>

            <div className="hidden h-16 w-16 shrink-0 place-items-center rounded-2xl bg-white/10 sm:grid">
              <BedDouble className="h-8 w-8 text-[#d9bd6c]" />
            </div>
          </div>
        </div>

        <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[0.95fr_1.05fr]">
          {/* Current allocations */}
          <div>
            <div className="mb-4 flex items-end justify-between">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.17em] text-slate-400">
                  Step 1
                </p>

                <h4 className="mt-1 text-lg font-black text-slate-950">
                  Current allocations
                </h4>
              </div>

              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-500">
                {allocations.length} active
              </span>
            </div>

            <div className="max-h-[27rem] overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50/50">
              {allocations.length === 0 ? (
                <div className="flex min-h-40 flex-col items-center justify-center p-6 text-center">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white">
                    <UserRound className="h-5 w-5 text-slate-400" />
                  </div>

                  <p className="mt-4 text-sm font-bold text-slate-700">
                    No active allocations
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    There are currently no students available
                    for transfer.
                  </p>
                </div>
              ) : (
                allocations.map((allocation) => {
                  const isSelected =
                    selected?.allocation_id ===
                    allocation.allocation_id;

                  return (
                    <button
                      key={allocation.allocation_id}
                      type="button"
                      onClick={() =>
                        selectAllocation(allocation)
                      }
                      disabled={transferring}
                      className={[
                        "group block w-full border-b border-slate-200 p-4 text-left transition last:border-b-0",
                        isSelected
                          ? "bg-[#173f35] text-white"
                          : "bg-white hover:bg-slate-50",
                        transferring
                          ? "cursor-not-allowed opacity-60"
                          : "",
                      ].join(" ")}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={[
                            "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
                            isSelected
                              ? "bg-white/10"
                              : "bg-[#f7f8fc]",
                          ].join(" ")}
                        >
                          <UserRound
                            className={[
                              "h-5 w-5",
                              isSelected
                                ? "text-[#d9bd6c]"
                                : "text-[#173f35]",
                            ].join(" ")}
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-3">
                            <p className="truncate text-sm font-black">
                              {allocation.student_name}
                            </p>

                            <ChevronRight
                              className={[
                                "h-4 w-4 shrink-0 transition",
                                isSelected
                                  ? "text-white/50"
                                  : "text-slate-300 group-hover:translate-x-0.5 group-hover:text-[#173f35]",
                              ].join(" ")}
                            />
                          </div>

                          <p
                            className={[
                              "mt-1 text-xs",
                              isSelected
                                ? "text-white/50"
                                : "text-slate-400",
                            ].join(" ")}
                          >
                            {allocation.student_number}
                          </p>

                          <div
                            className={[
                              "mt-3 inline-flex items-center gap-2 rounded-full px-2.5 py-1.5 text-[11px] font-bold",
                              isSelected
                                ? "bg-white/10 text-white/80"
                                : "bg-slate-100 text-slate-600",
                            ].join(" ")}
                          >
                            <MapPin className="h-3 w-3" />

                            {allocation.block_code}-
                            {allocation.room_number}

                            <span className="opacity-40">
                              •
                            </span>

                            Bed {allocation.bed_number}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Transfer controls */}
          <div>
            <div className="mb-4">
              <p className="text-[10px] font-black uppercase tracking-[0.17em] text-slate-400">
                Step 2
              </p>

              <h4 className="mt-1 text-lg font-black text-slate-950">
                Choose destination
              </h4>
            </div>

            {/* Selected student */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-white">
                  <UserRound className="h-5 w-5 text-[#173f35]" />
                </div>

                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.15em] text-slate-400">
                    Selected student
                  </p>

                  {selected ? (
                    <p className="mt-1 text-sm font-black text-slate-950">
                      {selected.student_name}
                    </p>
                  ) : (
                    <p className="mt-1 text-sm font-bold text-slate-400">
                      No allocation selected
                    </p>
                  )}
                </div>
              </div>

              {selected && (
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-white p-3">
                    <p className="text-[9px] font-black uppercase tracking-[0.14em] text-slate-400">
                      Student ID
                    </p>

                    <p className="mt-1 text-xs font-bold text-slate-700">
                      {selected.student_number}
                    </p>
                  </div>

                  <div className="rounded-xl bg-white p-3">
                    <p className="text-[9px] font-black uppercase tracking-[0.14em] text-slate-400">
                      Gender
                    </p>

                    <p className="mt-1 text-xs font-bold capitalize text-slate-700">
                      {selected.gender ?? "Unknown"}
                    </p>
                  </div>
                </div>
              )}

              {selected && (
                <div className="mt-3 flex items-center gap-3 rounded-xl bg-[#173f35] p-3 text-white">
                  <div className="grid h-9 w-9 place-items-center rounded-lg bg-white/10">
                    <BedDouble className="h-4 w-4 text-[#d9bd6c]" />
                  </div>

                  <div className="min-w-0">
                    <p className="text-[9px] font-black uppercase tracking-[0.14em] text-white/45">
                      Current location
                    </p>

                    <p className="mt-1 text-xs font-bold">
                      {selected.block_code}-
                      {selected.room_number} · Bed{" "}
                      {selected.bed_number}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* New block */}
            <label className="mt-5 block text-xs font-black uppercase tracking-[0.13em] text-slate-500">
              New block
            </label>

            <div className="relative mt-2">
              <select
                value={block}
                disabled={
                  !selected ||
                  !selected.gender ||
                  loadingBeds ||
                  transferring
                }
                onChange={(event) =>
                  loadBeds(
                    event.target.value,
                    selected?.gender ?? null
                  )
                }
                className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-4 py-3.5 pr-11 text-sm font-semibold text-slate-700 outline-none transition focus:border-[#173f35] focus:ring-4 focus:ring-[#173f35]/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value="">Select destination block</option>

                {BLOCKS.map((item) => (
                  <option
                    key={item.code}
                    value={item.code}
                  >
                    {item.name}
                  </option>
                ))}
              </select>

              <ChevronRight className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 rotate-90 text-slate-400" />
            </div>

            {/* New bed */}
            <label className="mt-5 block text-xs font-black uppercase tracking-[0.13em] text-slate-500">
              New bed
            </label>

            <div className="relative mt-2">
              <select
                value={selectedBed}
                disabled={
                  !block ||
                  loadingBeds ||
                  beds.length === 0 ||
                  transferring
                }
                onChange={(event) =>
                  setSelectedBed(event.target.value)
                }
                className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-4 py-3.5 pr-11 text-sm font-semibold text-slate-700 outline-none transition focus:border-[#173f35] focus:ring-4 focus:ring-[#173f35]/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value="">
                  {loadingBeds
                    ? "Loading compatible beds..."
                    : beds.length === 0
                    ? block
                      ? "No compatible beds available"
                      : "Select a block first"
                    : "Select destination bed"}
                </option>

                {beds.map((bed) => (
                  <option
                    key={bed.bed_id}
                    value={bed.bed_id}
                  >
                    {bed.block_code}-{bed.room_number} · Bed{" "}
                    {bed.bed_number}
                    {bed.room_gender_rule !== "any"
                      ? ` · ${bed.room_gender_rule}`
                      : ""}
                  </option>
                ))}
              </select>

              <ChevronRight className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 rotate-90 text-slate-400" />
            </div>

            {/* Destination preview */}
            {selectedNewBed && (
              <div className="mt-4 rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-white">
                    <BedDouble className="h-5 w-5 text-emerald-700" />
                  </div>

                  <div>
                    <p className="text-[9px] font-black uppercase tracking-[0.14em] text-emerald-600">
                      New location
                    </p>

                    <p className="mt-1 text-sm font-black text-emerald-950">
                      {selectedNewBed.block_code}-
                      {selectedNewBed.room_number} · Bed{" "}
                      {selectedNewBed.bed_number}
                    </p>

                    <p className="mt-1 text-xs text-emerald-700">
                      {floorFromRoom(
                        selectedNewBed.room_number
                      )}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Messages */}
            {message && (
              <div className="mt-4 flex items-start gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />

                <p className="text-xs font-semibold leading-5 text-emerald-800">
                  {message}
                </p>
              </div>
            )}

            {error && (
              <div className="mt-4 flex items-start gap-3 rounded-2xl border border-red-100 bg-red-50 p-4">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />

                <p className="text-xs font-semibold leading-5 text-red-800">
                  {error}
                </p>
              </div>
            )}

            {/* Transfer button */}
            <button
              type="button"
              disabled={
                transferring ||
                !selected ||
                !selectedBed
              }
              onClick={openTransferConfirmation}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#173f35] px-5 py-3.5 text-sm font-black text-white shadow-lg shadow-[#173f35]/15 transition hover:bg-[#102e27] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {transferring ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Transferring...
                </>
              ) : (
                <>
                  Review transfer
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>

            <div className="mt-4 flex items-start gap-3 rounded-2xl bg-slate-50 p-4">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#173f35]" />

              <p className="text-[11px] leading-5 text-slate-500">
                The server will verify the student, current
                allocation, destination bed availability, room
                status, and gender compatibility before the
                transfer is committed.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Confirmation modal */}
      {confirming && selected && selectedNewBed && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="transfer-confirmation-title"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-[2rem] border border-white/70 bg-white shadow-[0_30px_100px_rgba(15,23,42,0.28)]">
            {/* Modal header */}
            <div className="relative overflow-hidden bg-[#173f35] px-6 py-7 text-white sm:px-8">
              <div className="absolute -right-14 -top-16 h-44 w-44 rounded-full bg-[#c8a951]/10" />

              <div className="absolute -bottom-20 left-1/3 h-36 w-36 rounded-full bg-white/5" />

              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={transferring}
                aria-label="Close transfer confirmation"
                className="absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-white/70 transition hover:bg-white/15 hover:text-white disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="relative">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white/10">
                  <ShieldCheck className="h-6 w-6 text-[#d9bd6c]" />
                </div>

                <p className="mt-6 text-[10px] font-black uppercase tracking-[0.2em] text-white/45">
                  Final confirmation
                </p>

                <h3
                  id="transfer-confirmation-title"
                  className="mt-2 pr-8 text-2xl font-black tracking-tight"
                >
                  Confirm transfer
                </h3>

                <p className="mt-2 text-sm leading-6 text-white/60">
                  Review the current and destination
                  locations before committing the transfer.
                </p>
              </div>
            </div>

            {/* Transfer comparison */}
            <div className="p-6 sm:p-8">
              <div className="mb-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-white">
                    <UserRound className="h-5 w-5 text-[#173f35]" />
                  </div>

                  <div>
                    <p className="text-[9px] font-black uppercase tracking-[0.14em] text-slate-400">
                      Student
                    </p>

                    <p className="mt-1 text-sm font-black text-slate-950">
                      {selected.student_name}
                    </p>

                    <p className="mt-0.5 text-xs text-slate-400">
                      {selected.student_number}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-[9px] font-black uppercase tracking-[0.14em] text-slate-400">
                    Current
                  </p>

                  <p className="mt-2 text-sm font-black text-slate-950">
                    {selected.block_code}-
                    {selected.room_number}
                  </p>

                  <p className="mt-1 text-xs font-semibold text-slate-500">
                    Bed {selected.bed_number}
                  </p>
                </div>

                <div className="mx-auto grid h-9 w-9 place-items-center rounded-full bg-[#f8f2df]">
                  <ArrowRight className="h-4 w-4 text-[#8d711d]" />
                </div>

                <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
                  <p className="text-[9px] font-black uppercase tracking-[0.14em] text-emerald-600">
                    Destination
                  </p>

                  <p className="mt-2 text-sm font-black text-emerald-950">
                    {selectedNewBed.block_code}-
                    {selectedNewBed.room_number}
                  </p>

                  <p className="mt-1 text-xs font-semibold text-emerald-700">
                    Bed {selectedNewBed.bed_number}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-100 bg-[#f8f2df]/50 p-4">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#8d711d]" />

                <p className="text-xs leading-5 text-slate-600">
                  The student's current bed will be released
                  and the destination bed will become occupied
                  if the transfer succeeds.
                </p>
              </div>

              <div className="mt-7 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  disabled={transferring}
                  className="rounded-xl border border-slate-200 px-4 py-3.5 text-sm font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Go back
                </button>

                <button
                  type="button"
                  onClick={transfer}
                  disabled={transferring}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#173f35] px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#173f35]/15 transition hover:bg-[#102e27] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {transferring ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Transferring...
                    </>
                  ) : (
                    <>
                      Confirm transfer
                      <Check className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}