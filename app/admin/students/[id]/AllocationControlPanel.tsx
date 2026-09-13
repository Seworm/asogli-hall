"use client";

import { useMemo, useState, useTransition } from "react";
import {
  AlertCircle,
  BedDouble,
  CheckCircle2,
  ChevronDown,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Gender = "male" | "female";

type Student = {
  id: string;
  student_id: string;
  student_name: string;
  gender: Gender | null;
  eligible: boolean;
  is_active: boolean;
};

type Bed = {
  id: string;
  bed_number: number;
  bed_code: string;
  status: "available" | "occupied" | "maintenance" | "inactive";
};

type Room = {
  id: string;
  room_code: string;
  room_number: string;
  floor: string;
  capacity: number;
  gender_rule: "any" | "male_only" | "female_only";
  status: "active" | "reserved" | "maintenance" | "inactive";
  block: {
    id: string;
    code: string;
    name: string;
  };
  beds: Bed[];
};

type Props = {
  student: Student;
  rooms: Room[];
  hasActiveAllocation: boolean;
  currentBedId?: string | null;
};

function genderLabel(gender: Gender | null) {
  if (!gender) return "Gender not set";
  return gender === "male" ? "Male" : "Female";
}

function roomRuleLabel(rule: Room["gender_rule"]) {
  if (rule === "male_only") return "Male only";
  if (rule === "female_only") return "Female only";
  return "Any gender";
}

function roomIsCompatible(room: Room, gender: Gender | null) {
  if (!gender) return false;

  if (room.status !== "active") return false;

  if (room.gender_rule === "male_only" && gender !== "male") {
    return false;
  }

  if (room.gender_rule === "female_only" && gender !== "female") {
    return false;
  }

  const occupiedBeds = room.beds.filter(
    (bed) => bed.status === "occupied"
  );

  return occupiedBeds.length < room.capacity;
}

export default function AllocationControlPanel({
  student,
  rooms,
  hasActiveAllocation,
  currentBedId,
}: Props) {
  const supabase = createClient();

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"allocate" | "transfer">(
    hasActiveAllocation ? "transfer" : "allocate"
  );

  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [selectedBedId, setSelectedBedId] = useState("");

  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();

  const compatibleRooms = useMemo(() => {
    return rooms.filter((room) =>
      roomIsCompatible(room, student.gender)
    );
  }, [rooms, student.gender]);

  const selectedRoom = useMemo(() => {
    return rooms.find((room) => room.id === selectedRoomId) ?? null;
  }, [rooms, selectedRoomId]);

  const availableBeds = useMemo(() => {
    if (!selectedRoom) return [];

    return selectedRoom.beds.filter(
      (bed) =>
        bed.status === "available" &&
        bed.id !== currentBedId
    );
  }, [selectedRoom, currentBedId]);

  const openAllocate = () => {
    setMode(hasActiveAllocation ? "transfer" : "allocate");
    setOpen(true);
    setError(null);
    setSuccess(null);
    setSelectedRoomId("");
    setSelectedBedId("");
    setNotes("");
  };

  const close = () => {
    if (isPending) return;

    setOpen(false);
    setError(null);
    setSuccess(null);
  };

  const submitAllocation = () => {
    if (!student.gender) {
      setError(
        "Student gender must be set before a bed can be allocated."
      );
      return;
    }

    if (!student.eligible) {
      setError(
        "This student is currently not eligible for accommodation."
      );
      return;
    }

    if (!student.is_active) {
      setError(
        "This student account is inactive."
      );
      return;
    }

    if (!selectedBedId) {
      setError("Select an available bed.");
      return;
    }

    setError(null);

    startTransition(async () => {
      const functionName =
        mode === "allocate"
          ? "allocate_student_bed"
          : "transfer_student";

      const { data, error: rpcError } = await supabase.rpc(
        functionName,
        mode === "allocate"
          ? {
              p_student_id: student.id,
              p_bed_id: selectedBedId,
              p_notes: notes || null,
            }
          : {
              p_student_id: student.id,
              p_new_bed_id: selectedBedId,
              p_notes: notes || null,
            }
      );

      if (rpcError) {
        setError(
          rpcError.message || "The allocation could not be completed."
        );
        return;
      }

      setSuccess(
        mode === "allocate"
          ? "Bed allocated successfully."
          : "Student transferred successfully."
      );

      setTimeout(() => {
        window.location.reload();
      }, 700);

      console.log(data);
    });
  };

  const cancelAllocation = () => {
    if (!hasActiveAllocation) return;

    const confirmed = window.confirm(
      "Cancel this student's current accommodation allocation?\n\nThe current bed will immediately become available."
    );

    if (!confirmed) return;

    setError(null);

    startTransition(async () => {
      const { error: rpcError } = await supabase.rpc(
        "cancel_student_allocation",
        {
          p_student_id: student.id,
          p_reason:
            reason.trim() ||
            "Allocation cancelled by administrator",
        }
      );

      if (rpcError) {
        setError(
          rpcError.message ||
            "The allocation could not be cancelled."
        );
        return;
      }

      setSuccess("Allocation cancelled successfully.");

      setTimeout(() => {
        window.location.reload();
      }, 700);
    });
  };

  return (
    <>
      <div className="rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-5 p-6 sm:p-7 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-900 text-white">
                <BedDouble className="h-5 w-5" />
              </div>

              <div>
                <h2 className="text-lg font-semibold text-slate-950">
                  Accommodation control
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Manage this student's room and bed assignment.
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <span
                className={`inline-flex items-center rounded-full px-3 py-1.5 text-xs font-semibold ${
                  student.eligible
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-red-50 text-red-700"
                }`}
              >
                {student.eligible
                  ? "Eligible"
                  : "Not eligible"}
              </span>

              <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                {genderLabel(student.gender)}
              </span>

              {hasActiveAllocation && (
                <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
                  Currently allocated
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openAllocate}
              disabled={
                isPending ||
                !student.is_active ||
                !student.eligible ||
                !student.gender
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <BedDouble className="h-4 w-4" />
              {hasActiveAllocation
                ? "Change bed"
                : "Allocate bed"}
            </button>

            {hasActiveAllocation && (
              <button
                type="button"
                onClick={cancelAllocation}
                disabled={isPending}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-40"
              >
                {isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <X className="h-4 w-4" />
                )}
                Cancel
              </button>
            )}
          </div>
        </div>

        {(!student.gender ||
          !student.eligible ||
          !student.is_active) && (
          <div className="border-t border-slate-100 bg-amber-50/60 px-6 py-4 sm:px-7">
            <div className="flex gap-3">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />

              <div className="text-sm">
                <p className="font-semibold text-amber-900">
                  Allocation unavailable
                </p>

                <ul className="mt-1 space-y-1 text-amber-800">
                  {!student.is_active && (
                    <li>Student account is inactive.</li>
                  )}

                  {!student.eligible && (
                    <li>
                      Student is not eligible for accommodation.
                    </li>
                  )}

                  {!student.gender && (
                    <li>
                      Student gender must be set before allocation.
                    </li>
                  )}
                </ul>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="border-t border-red-100 bg-red-50 px-6 py-4 sm:px-7">
            <div className="flex gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />

              <div>
                <p className="text-sm font-semibold text-red-900">
                  Action failed
                </p>

                <p className="mt-1 text-sm text-red-700">
                  {error}
                </p>
              </div>
            </div>
          </div>
        )}

        {success && (
          <div className="border-t border-emerald-100 bg-emerald-50 px-6 py-4 sm:px-7">
            <div className="flex gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />

              <p className="text-sm font-semibold text-emerald-800">
                {success}
              </p>
            </div>
          </div>
        )}

        {hasActiveAllocation && (
          <div className="border-t border-slate-100 px-6 py-5 sm:px-7">
            <label className="block text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
              Cancellation reason
            </label>

            <input
              value={reason}
              onChange={(event) =>
                setReason(event.target.value)
              }
              placeholder="Optional reason for cancellation"
              className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:bg-white"
            />
          </div>
        )}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5 sm:px-7">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                  {mode === "allocate"
                    ? "New allocation"
                    : "Change accommodation"}
                </p>

                <h3 className="mt-1 text-xl font-semibold text-slate-950">
                  Select room and bed
                </h3>
              </div>

              <button
                type="button"
                onClick={close}
                disabled={isPending}
                className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[calc(90vh-160px)] overflow-y-auto p-6 sm:p-7">
              <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
                <div>
                  <label className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                    Room
                  </label>

                  <div className="mt-2">
                    <select
                      value={selectedRoomId}
                      onChange={(event) => {
                        setSelectedRoomId(event.target.value);
                        setSelectedBedId("");
                      }}
                      className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-900 outline-none focus:border-slate-400 focus:bg-white"
                    >
                      <option value="">
                        Select a room
                      </option>

                      {compatibleRooms.map((room) => {
                        const availableCount =
                          room.beds.filter(
                            (bed) =>
                              bed.status === "available" &&
                              bed.id !== currentBedId
                          ).length;

                        return (
                          <option
                            key={room.id}
                            value={room.id}
                            disabled={availableCount === 0}
                          >
                            {room.block.code} · Room{" "}
                            {room.room_number} ·{" "}
                            {availableCount} bed
                            {availableCount === 1 ? "" : "s"} available
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {selectedRoom && (
                    <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="font-semibold text-slate-950">
                            {selectedRoom.block.name}
                          </p>

                          <p className="mt-1 text-sm text-slate-500">
                            Room {selectedRoom.room_number} ·{" "}
                            {selectedRoom.floor}
                          </p>
                        </div>

                        <span className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm">
                          {roomRuleLabel(
                            selectedRoom.gender_rule
                          )}
                        </span>
                      </div>

                      <div className="mt-4 flex items-center gap-2 text-sm text-slate-500">
                        <Users className="h-4 w-4" />

                        <span>
                          {
                            selectedRoom.beds.filter(
                              (bed) =>
                                bed.status === "occupied"
                            ).length
                          }{" "}
                          of {selectedRoom.capacity} occupied
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                    Bed
                  </label>

                  <div className="mt-2 grid grid-cols-2 gap-3">
                    {selectedRoom ? (
                      selectedRoom.beds.map((bed) => {
                        const available =
                          bed.status === "available" &&
                          bed.id !== currentBedId;

                        const selected =
                          selectedBedId === bed.id;

                        return (
                          <button
                            key={bed.id}
                            type="button"
                            disabled={!available}
                            onClick={() =>
                              setSelectedBedId(bed.id)
                            }
                            className={`rounded-2xl border p-4 text-left transition ${
                              selected
                                ? "border-slate-950 bg-slate-950 text-white"
                                : available
                                  ? "border-slate-200 bg-white hover:border-slate-400"
                                  : "cursor-not-allowed border-slate-100 bg-slate-50 opacity-50"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <BedDouble className="h-5 w-5" />

                              {selected && (
                                <CheckCircle2 className="h-5 w-5" />
                              )}
                            </div>

                            <p className="mt-3 text-sm font-semibold">
                              Bed {bed.bed_number}
                            </p>

                            <p
                              className={`mt-1 text-xs ${
                                selected
                                  ? "text-slate-300"
                                  : "text-slate-500"
                              }`}
                            >
                              {available
                                ? bed.bed_code
                                : bed.status === "occupied"
                                  ? "Occupied"
                                  : bed.status}
                            </p>
                          </button>
                        );
                      })
                    ) : (
                      <div className="col-span-2 rounded-2xl border border-dashed border-slate-200 p-8 text-center">
                        <BedDouble className="mx-auto h-7 w-7 text-slate-300" />

                        <p className="mt-3 text-sm font-medium text-slate-600">
                          Select a room first
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <label className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                  Notes
                </label>

                <textarea
                  value={notes}
                  onChange={(event) =>
                    setNotes(event.target.value)
                  }
                  rows={3}
                  placeholder="Optional allocation note"
                  className="mt-2 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none focus:border-slate-400 focus:bg-white"
                />
              </div>

              {error && (
                <div className="mt-5 rounded-2xl border border-red-100 bg-red-50 p-4">
                  <div className="flex gap-3">
                    <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />

                    <p className="text-sm text-red-700">
                      {error}
                    </p>
                  </div>
                </div>
              )}

              <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={close}
                  disabled={isPending}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={submitAllocation}
                  disabled={
                    isPending ||
                    !selectedBedId
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      {mode === "allocate"
                        ? "Confirm allocation"
                        : "Confirm transfer"}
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
