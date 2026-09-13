"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Check,
  CheckCircle2,
  ChevronRight,
  Home,
  Info,
  Loader2,
  MapPin,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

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

type Props = {
  beds: Bed[];
  studentId: string;
  studentGender: "male" | "female" | null;
};

type Block = {
  code: string;
  name: string;
  beds: Bed[];
};

const BLOCK_ORDER = ["DOME", "AHOE", "HLIHA", "BANKOE"];

function bedAcceptsGender(
  bed: Bed,
  gender: "male" | "female" | null
) {
  if (!gender) return false;

  if (bed.room_gender_rule === "any") return true;

  if (
    bed.room_gender_rule === "male_only" &&
    gender === "male"
  ) {
    return true;
  }

  if (
    bed.room_gender_rule === "female_only" &&
    gender === "female"
  ) {
    return true;
  }

  return false;
}

function floorFromRoom(roomNumber: string) {
  const number = Number(roomNumber);

  if (number >= 1 && number <= 10) return 1;
  if (number >= 11 && number <= 20) return 2;
  if (number >= 21 && number <= 30) return 3;
  if (number >= 31 && number <= 40) return 4;

  return 0;
}

function floorLabel(floor: number) {
  if (floor === 1) return "Ground floor";
  if (floor === 2) return "First floor";
  if (floor === 3) return "Second floor";
  if (floor === 4) return "Third floor";

  return "Unknown floor";
}

function roomSort(a: string, b: string) {
  return Number(a) - Number(b);
}

export default function AllocationSelector({
  beds,
  studentId,
  studentGender,
}: Props) {
  const router = useRouter();

  const [selectedBlock, setSelectedBlock] = useState("");
  const [selectedFloor, setSelectedFloor] = useState<number | null>(
    null
  );
  const [selectedRoom, setSelectedRoom] = useState<string | null>(
    null
  );
  const [selectedBed, setSelectedBed] = useState<Bed | null>(null);

  const [allocating, setAllocating] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showConfirmation, setShowConfirmation] = useState(false);

  /*
   * Client-side compatibility filter.
   *
   * This is only for the UI.
   * The database/RPC remains authoritative.
   */
  const compatibleBeds = useMemo(() => {
    return beds.filter((bed) =>
      bedAcceptsGender(bed, studentGender)
    );
  }, [beds, studentGender]);

  /*
   * Group beds into blocks and enforce the
   * official Asogli Hall block order.
   */
  const blocks = useMemo<Block[]>(() => {
    const map = new Map<string, Block>();

    for (const bed of compatibleBeds) {
      if (!map.has(bed.block_code)) {
        map.set(bed.block_code, {
          code: bed.block_code,
          name: bed.block_name,
          beds: [],
        });
      }

      map.get(bed.block_code)!.beds.push(bed);
    }

    return Array.from(map.values()).sort((a, b) => {
      const aIndex = BLOCK_ORDER.indexOf(a.code);
      const bIndex = BLOCK_ORDER.indexOf(b.code);

      return (
        (aIndex === -1 ? 999 : aIndex) -
        (bIndex === -1 ? 999 : bIndex)
      );
    });
  }, [compatibleBeds]);

  const activeBlock = useMemo(() => {
    return (
      blocks.find((block) => block.code === selectedBlock) ?? null
    );
  }, [blocks, selectedBlock]);

  /*
   * Floors available inside the selected block.
   */
  const floors = useMemo(() => {
    if (!activeBlock) return [];

    return [1, 2, 3, 4].map((floor) => {
      const floorBeds = activeBlock.beds.filter(
        (bed) => floorFromRoom(bed.room_number) === floor
      );

      const rooms = new Set(
        floorBeds.map((bed) => bed.room_number)
      );

      return {
        floor,
        label: floorLabel(floor),
        rooms: rooms.size,
        beds: floorBeds.length,
      };
    });
  }, [activeBlock]);

  /*
   * Rooms available inside the selected floor.
   */
  const rooms = useMemo(() => {
    if (!activeBlock || selectedFloor === null) return [];

    const map = new Map<string, Bed[]>();

    for (const bed of activeBlock.beds) {
      if (floorFromRoom(bed.room_number) !== selectedFloor) {
        continue;
      }

      if (!map.has(bed.room_number)) {
        map.set(bed.room_number, []);
      }

      map.get(bed.room_number)!.push(bed);
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => roomSort(a, b))
      .map(([roomNumber, roomBeds]) => ({
        roomNumber,
        beds: roomBeds.sort(
          (a, b) => a.bed_number - b.bed_number
        ),
      }));
  }, [activeBlock, selectedFloor]);

  const activeRoom = useMemo(() => {
    return (
      rooms.find(
        (room) => room.roomNumber === selectedRoom
      ) ?? null
    );
  }, [rooms, selectedRoom]);

  function clearMessages() {
    setError("");
    setSuccess("");
  }

  function chooseBlock(code: string) {
    setSelectedBlock(code);
    setSelectedFloor(null);
    setSelectedRoom(null);
    setSelectedBed(null);
    setShowConfirmation(false);
    clearMessages();
  }

  function chooseFloor(floor: number) {
    setSelectedFloor(floor);
    setSelectedRoom(null);
    setSelectedBed(null);
    setShowConfirmation(false);
    clearMessages();
  }

  function chooseRoom(roomNumber: string) {
    setSelectedRoom(roomNumber);
    setSelectedBed(null);
    setShowConfirmation(false);
    clearMessages();
  }

  function chooseBed(bed: Bed) {
    setSelectedBed(bed);
    setShowConfirmation(false);
    clearMessages();
  }

  function goBackToBlocks() {
    setSelectedBlock("");
    setSelectedFloor(null);
    setSelectedRoom(null);
    setSelectedBed(null);
    setShowConfirmation(false);
    clearMessages();
  }

  function goBackToFloors() {
    setSelectedFloor(null);
    setSelectedRoom(null);
    setSelectedBed(null);
    setShowConfirmation(false);
    clearMessages();
  }

  function goBackToRooms() {
    setSelectedRoom(null);
    setSelectedBed(null);
    setShowConfirmation(false);
    clearMessages();
  }

  function clearBedSelection() {
    setSelectedBed(null);
    setShowConfirmation(false);
    clearMessages();
  }

  function allocateSelectedBed() {
    if (!selectedBed) return;

    if (!studentGender) {
      setError(
        "Your gender must be recorded before a bed can be allocated."
      );
      return;
    }

    if (!bedAcceptsGender(selectedBed, studentGender)) {
      setSelectedBed(null);

      setError(
        "This bed is not compatible with your accommodation category."
      );

      return;
    }

    clearMessages();
    setShowConfirmation(true);
  }

  async function confirmAllocation() {
    if (!selectedBed) return;

    setShowConfirmation(false);
    setAllocating(true);
    clearMessages();

    try {
      const supabase = createClient();

      const { data, error: rpcError } =
        await supabase.rpc("allocate_bed", {
          p_student_id: studentId,
          p_bed_id: selectedBed.bed_id,
          p_notes: null,
        });

      if (rpcError) {
        setError(
          rpcError.message ||
            "The bed could not be allocated. It may no longer be available."
        );

        setSelectedBed(null);
        router.refresh();
        return;
      }

      if (!data) {
        setError(
          "Allocation could not be confirmed by the server."
        );

        setSelectedBed(null);
        router.refresh();
        return;
      }

      setSuccess("Bed allocated successfully.");
      setSelectedBed(null);

      router.refresh();
    } catch {
      setError(
        "An unexpected error occurred while allocating the bed."
      );

      setSelectedBed(null);
      router.refresh();
    } finally {
      setAllocating(false);
    }
  }

  /*
   * Gender must exist before allocation.
   */
  if (!studentGender) {
    return (
      <section className="rounded-3xl border border-amber-200 bg-amber-50 p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <Info className="h-6 w-6" />
          </div>

          <div className="flex-1">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-700">
              Action required
            </p>

            <h3 className="mt-1 text-xl font-bold text-slate-950">
              Complete your accommodation profile
            </h3>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              Your accommodation category must be recorded before
              the system can show eligible rooms and beds.
            </p>

            <button
              type="button"
              onClick={() => router.push("/student/profile")}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#173f35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#12352d]"
            >
              Complete profile
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
    );
  }

  /*
   * No eligible beds.
   */
  if (compatibleBeds.length === 0) {
    return (
      <section className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
          <BedDouble className="h-7 w-7" />
        </div>

        <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
          Allocation unavailable
        </p>

        <h3 className="mt-2 text-xl font-bold text-slate-950">
          No eligible beds are currently available
        </h3>

        <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">
          There are currently no available beds matching your
          accommodation category. Please check again later or
          contact the hall administration.
        </p>
      </section>
    );
  }

  const steps = [
    {
      number: 1,
      label: "Block",
      complete: Boolean(selectedBlock),
      active: !selectedBlock,
    },
    {
      number: 2,
      label: "Floor",
      complete: selectedFloor !== null,
      active:
        Boolean(selectedBlock) &&
        selectedFloor === null,
    },
    {
      number: 3,
      label: "Room",
      complete: Boolean(selectedRoom),
      active:
        Boolean(selectedBlock) &&
        selectedFloor !== null &&
        selectedRoom === null,
    },
    {
      number: 4,
      label: "Bed",
      complete: Boolean(selectedBed),
      active:
        Boolean(selectedBlock) &&
        selectedFloor !== null &&
        Boolean(selectedRoom),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Messages */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <X className="mt-0.5 h-5 w-5 shrink-0" />

          <div className="flex-1">
            <p className="font-bold">
              Allocation could not be completed
            </p>

            <p className="mt-1 leading-5">
              {error}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setError("")}
            className="rounded-lg p-1 text-red-600 transition hover:bg-red-100"
            aria-label="Dismiss error"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />

          <div>
            <p className="font-bold">
              Allocation successful
            </p>

            <p className="mt-1 leading-5">
              Your accommodation has been recorded successfully.
            </p>
          </div>
        </div>
      )}

      {/* Progress / breadcrumb */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-5 sm:px-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#173f35]">
                Asogli Hall
              </p>

              <h2 className="mt-1 text-xl font-bold text-slate-950">
                Choose your accommodation
              </h2>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
              <ShieldCheck className="h-4 w-4 text-[#173f35]" />
              Secure allocation
            </div>
          </div>
        </div>

        <div className="px-5 py-5 sm:px-7">
          <div className="grid grid-cols-4 gap-2">
            {steps.map((step, index) => (
              <div key={step.number} className="relative">
                {index < steps.length - 1 && (
                  <div
                    className={`absolute left-[calc(50%+18px)] right-[calc(-50%+18px)] top-4 h-px ${
                      steps[index + 1].complete
                        ? "bg-[#173f35]"
                        : "bg-slate-200"
                    }`}
                  />
                )}

                <div className="relative flex flex-col items-center">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold transition ${
                      step.complete
                        ? "border-[#173f35] bg-[#173f35] text-white"
                        : step.active
                          ? "border-[#c8a951] bg-white text-[#173f35]"
                          : "border-slate-200 bg-white text-slate-400"
                    }`}
                  >
                    {step.complete ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      step.number
                    )}
                  </div>

                  <span
                    className={`mt-2 text-[11px] font-bold sm:text-xs ${
                      step.complete || step.active
                        ? "text-slate-900"
                        : "text-slate-400"
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Current selection breadcrumb */}
          {(selectedBlock ||
            selectedFloor !== null ||
            selectedRoom ||
            selectedBed) && (
            <div className="mt-5 flex flex-wrap items-center gap-1.5 rounded-2xl bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-600">
              <Home className="h-4 w-4 text-[#173f35]" />

              <span>
                {activeBlock?.name ?? "Block"}
              </span>

              {selectedFloor !== null && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                  <span>
                    {floorLabel(selectedFloor)}
                  </span>
                </>
              )}

              {selectedRoom && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                  <span>Room {selectedRoom}</span>
                </>
              )}

              {selectedBed && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                  <span>Bed {selectedBed.bed_number}</span>
                </>
              )}
            </div>
          )}
        </div>
      </section>

      {/* STEP 1: BLOCK */}
      {!selectedBlock && (
        <section className="space-y-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#c8a951]">
              Step 1
            </p>

            <h3 className="mt-1 text-2xl font-bold text-slate-950">
              Choose a block
            </h3>

            <p className="mt-1 text-sm text-slate-600">
              Select the Asogli Hall block where you would like
              to stay.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {blocks.map((block) => {
              const roomCount = new Set(
                block.beds.map((bed) => bed.room_id)
              ).size;

              return (
                <button
                  key={block.code}
                  type="button"
                  onClick={() => chooseBlock(block.code)}
                  className="group relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#c8a951] hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#c8a951] focus:ring-offset-2"
                >
                  <div className="absolute right-0 top-0 h-24 w-24 rounded-bl-full bg-[#173f35]/5 transition group-hover:bg-[#c8a951]/10" />

                  <div className="relative">
                    <div className="flex items-start justify-between">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#173f35] text-white shadow-sm">
                        <Home className="h-6 w-6" />
                      </div>

                      <div className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-400 transition group-hover:border-[#c8a951] group-hover:bg-[#c8a951] group-hover:text-[#173f35]">
                        <ArrowRight className="h-4 w-4" />
                      </div>
                    </div>

                    <p className="mt-7 text-xs font-bold uppercase tracking-[0.16em] text-[#c8a951]">
                      Block {block.code}
                    </p>

                    <h4 className="mt-1 text-xl font-bold text-slate-950">
                      {block.name}
                    </h4>

                    <div className="mt-5 flex flex-wrap gap-2">
                      <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                        {roomCount} rooms
                      </span>

                      <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                        {block.beds.length} beds available
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* STEP 2: FLOOR */}
      {selectedBlock && selectedFloor === null && (
        <section className="space-y-5">
          <button
            type="button"
            onClick={goBackToBlocks}
            className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 transition hover:text-[#173f35]"
          >
            <ArrowLeft className="h-4 w-4" />
            All blocks
          </button>

          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#c8a951]">
              Step 2 · {activeBlock?.name}
            </p>

            <h3 className="mt-1 text-2xl font-bold text-slate-950">
              Choose a floor
            </h3>

            <p className="mt-1 text-sm text-slate-600">
              Browse the available rooms on your preferred floor.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {floors.map((item) => {
              const unavailable = item.beds === 0;

              return (
                <button
                  key={item.floor}
                  type="button"
                  disabled={unavailable}
                  onClick={() => chooseFloor(item.floor)}
                  className={`group rounded-3xl border p-5 text-left transition ${
                    unavailable
                      ? "cursor-not-allowed border-slate-100 bg-slate-50 opacity-50"
                      : "border-slate-200 bg-white shadow-sm hover:-translate-y-0.5 hover:border-[#c8a951] hover:shadow-md"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#173f35] text-lg font-black text-white">
                      {item.floor}
                    </div>

                    {!unavailable && (
                      <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:text-[#173f35]" />
                    )}
                  </div>

                  <h4 className="mt-5 font-bold text-slate-950">
                    {item.label}
                  </h4>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                      {item.rooms} rooms
                    </span>

                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                      {item.beds} beds
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* STEP 3: ROOM */}
      {selectedBlock &&
        selectedFloor !== null &&
        selectedRoom === null && (
          <section className="space-y-5">
            <button
              type="button"
              onClick={goBackToFloors}
              className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 transition hover:text-[#173f35]"
            >
              <ArrowLeft className="h-4 w-4" />
              {activeBlock?.name}
            </button>

            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#c8a951]">
                Step 3 · {floorLabel(selectedFloor)}
              </p>

              <h3 className="mt-1 text-2xl font-bold text-slate-950">
                Choose a room
              </h3>

              <p className="mt-1 text-sm text-slate-600">
                Select a room to view its currently available beds.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {rooms.map((room) => {
                const capacity =
                  room.beds[0]?.capacity ?? 4;

                return (
                  <button
                    key={room.roomNumber}
                    type="button"
                    onClick={() =>
                      chooseRoom(room.roomNumber)
                    }
                    className="group rounded-3xl border border-slate-200 bg-white p-5 text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#c8a951] hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#c8a951] focus:ring-offset-2"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-[#173f35] transition group-hover:bg-[#173f35] group-hover:text-white">
                        <MapPin className="h-5 w-5" />
                      </div>

                      <ArrowRight className="mt-2 h-4 w-4 text-slate-300 transition group-hover:text-[#173f35]" />
                    </div>

                    <p className="mt-5 text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                      Room
                    </p>

                    <p className="mt-0.5 text-2xl font-black text-slate-950">
                      {room.roomNumber}
                    </p>

                    <div className="mt-4 flex items-center gap-2 text-sm">
                      <BedDouble className="h-4 w-4 text-[#173f35]" />

                      <span className="font-bold text-slate-700">
                        {room.beds.length} of {capacity} beds
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-emerald-700">
                      currently available
                    </p>
                  </button>
                );
              })}
            </div>
          </section>
        )}

      {/* STEP 4: BED */}
      {selectedBlock &&
        selectedFloor !== null &&
        selectedRoom !== null &&
        activeRoom && (
          <section className="space-y-5">
            <button
              type="button"
              onClick={goBackToRooms}
              className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 transition hover:text-[#173f35]"
            >
              <ArrowLeft className="h-4 w-4" />
              Rooms
            </button>

            <div className="overflow-hidden rounded-3xl bg-[#173f35] text-white shadow-lg">
              <div className="relative p-6 sm:p-8">
                <div className="absolute right-0 top-0 h-40 w-40 rounded-bl-full bg-[#c8a951]/10" />

                <div className="relative">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#c8a951]">
                        Step 4
                      </p>

                      <h3 className="mt-2 text-3xl font-black">
                        Room {selectedRoom}
                      </h3>

                      <p className="mt-1 text-sm text-white/70">
                        {activeBlock?.name} ·{" "}
                        {floorLabel(selectedFloor)}
                      </p>
                    </div>

                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10">
                      <BedDouble className="h-6 w-6 text-[#c8a951]" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h4 className="font-bold text-slate-950">
                    Select your bed
                  </h4>

                  <p className="mt-1 text-sm text-slate-500">
                    Choose one of the beds currently available.
                  </p>
                </div>

                <span className="inline-flex w-fit items-center rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
                  {activeRoom.beds.length} available
                </span>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {activeRoom.beds.map((bed) => {
                  const selected =
                    selectedBed?.bed_id === bed.bed_id;

                  return (
                    <button
                      key={bed.bed_id}
                      type="button"
                      disabled={allocating}
                      onClick={() => chooseBed(bed)}
                      className={`group relative rounded-2xl border p-4 text-left transition duration-200 focus:outline-none focus:ring-2 focus:ring-[#c8a951] focus:ring-offset-2 ${
                        selected
                          ? "border-[#173f35] bg-[#173f35] text-white shadow-lg"
                          : "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-[#c8a951] hover:shadow-md"
                      }`}
                    >
                      {selected && (
                        <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-[#c8a951] text-[#173f35]">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}

                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                          selected
                            ? "bg-white/10"
                            : "bg-slate-100"
                        }`}
                      >
                        <BedDouble
                          className={`h-5 w-5 ${
                            selected
                              ? "text-[#c8a951]"
                              : "text-[#173f35]"
                          }`}
                        />
                      </div>

                      <p
                        className={`mt-4 text-xs font-bold uppercase tracking-[0.12em] ${
                          selected
                            ? "text-white/60"
                            : "text-slate-400"
                        }`}
                      >
                        Bed
                      </p>

                      <p className="mt-0.5 text-xl font-black">
                        {bed.bed_number}
                      </p>

                      <p
                        className={`mt-1 text-xs font-semibold ${
                          selected
                            ? "text-emerald-200"
                            : "text-emerald-700"
                        }`}
                      >
                        Available
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 flex items-start gap-3 rounded-2xl bg-slate-50 p-4">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#173f35]" />

                <p className="text-xs leading-5 text-slate-600">
                  Availability can change while other students are
                  making selections. The server will perform the
                  final eligibility and availability check before
                  confirming your allocation.
                </p>
              </div>
            </div>
          </section>
        )}

      {/* Selection tray */}
      {selectedBed && !showConfirmation && (
        <div className="sticky bottom-4 z-30">
          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-2xl ring-1 ring-black/5 sm:p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#173f35] text-[#c8a951]">
                  <BedDouble className="h-5 w-5" />
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">
                    Selected bed
                  </p>

                  <p className="mt-0.5 font-bold text-slate-950">
                    {selectedBed.block_name} · Room{" "}
                    {selectedBed.room_number} · Bed{" "}
                    {selectedBed.bed_number}
                  </p>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={clearBedSelection}
                  disabled={allocating}
                  className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-50 sm:flex-none"
                >
                  Clear
                </button>

                <button
                  type="button"
                  onClick={allocateSelectedBed}
                  disabled={allocating}
                  className="flex-1 rounded-xl bg-[#173f35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#12352d] disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
                >
                  Review allocation
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Guidance */}
      {!selectedBlock && (
        <div className="rounded-3xl border border-[#c8a951]/30 bg-[#c8a951]/5 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#c8a951]/15 text-[#173f35]">
              <Sparkles className="h-5 w-5" />
            </div>

            <div>
              <p className="font-bold text-slate-950">
                How allocation works
              </p>

              <p className="mt-1 text-sm leading-6 text-slate-600">
                Choose your preferred block, explore its floor,
                select a room, choose an available bed, and review
                your selection before confirmation.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation modal */}
      {showConfirmation && selectedBed && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="allocation-confirmation-title"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl">
            {/* Modal header */}
            <div className="relative overflow-hidden bg-[#173f35] p-6 text-white sm:p-7">
              <div className="absolute right-0 top-0 h-32 w-32 rounded-bl-full bg-[#c8a951]/10" />

              <div className="relative flex items-start justify-between gap-4">
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#c8a951] text-[#173f35]">
                    <ShieldCheck className="h-6 w-6" />
                  </div>

                  <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-[#c8a951]">
                    Final confirmation
                  </p>

                  <h3
                    id="allocation-confirmation-title"
                    className="mt-1 text-2xl font-black"
                  >
                    Confirm your accommodation
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-white/70">
                    Please review your selected location before
                    submitting the allocation.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setShowConfirmation(false)
                  }
                  className="rounded-xl p-2 text-white/60 transition hover:bg-white/10 hover:text-white"
                  aria-label="Close confirmation"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Selection */}
            <div className="space-y-4 p-5 sm:p-7">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-[#173f35] shadow-sm">
                    <BedDouble className="h-6 w-6" />
                  </div>

                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                      Selected location
                    </p>

                    <p className="mt-1 text-lg font-black text-slate-950">
                      {selectedBed.block_name}
                    </p>

                    <p className="mt-1 text-sm font-semibold text-slate-600">
                      Room {selectedBed.room_number} · Bed{" "}
                      {selectedBed.bed_number}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {floorLabel(
                        floorFromRoom(
                          selectedBed.room_number
                        )
                      )}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />

                <p className="text-xs leading-5 text-amber-800">
                  Once confirmed, this bed will be allocated to
                  your student account and will no longer be
                  available to other students.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setShowConfirmation(false)
                  }
                  className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-50"
                >
                  Go back
                </button>

                <button
                  type="button"
                  onClick={confirmAllocation}
                  disabled={allocating}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#173f35] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#12352d] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {allocating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Confirming...
                    </>
                  ) : (
                    <>
                      Confirm bed
                      <Check className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}