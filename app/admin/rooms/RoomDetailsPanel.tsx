"use client";

import {
  BedDouble,
  CheckCircle2,
  DoorOpen,
  Lock,
  Save,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type RoomStatus =
  | "active"
  | "reserved"
  | "maintenance"
  | "inactive";

type RoomGenderRule =
  | "any"
  | "male_only"
  | "female_only";

type BedStatus =
  | "available"
  | "occupied"
  | "maintenance"
  | "inactive";

type RoomBed = {
  id: string;
  bed_code: string;
  status: BedStatus;
};

type Room = {
  id: string;
  room_code: string;
  block: string;
  floor: string;
  room_number: string;
  capacity: number;
  gender_rule: RoomGenderRule;
  status: RoomStatus;
  occupied: number;
  available: number;
};

function statusLabel(status: RoomStatus) {
  switch (status) {
    case "active":
      return "Operational";
    case "reserved":
      return "Reserved";
    case "maintenance":
      return "Maintenance";
    case "inactive":
      return "Inactive";
  }
}

function statusClasses(status: RoomStatus) {
  switch (status) {
    case "active":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "reserved":
      return "border-amber-200 bg-amber-50 text-amber-700";
    case "maintenance":
      return "border-rose-200 bg-rose-50 text-rose-700";
    case "inactive":
      return "border-slate-200 bg-slate-100 text-slate-600";
  }
}

function genderLabel(rule: RoomGenderRule) {
  switch (rule) {
    case "male_only":
      return "Male only";
    case "female_only":
      return "Female only";
    default:
      return "No gender restriction";
  }
}

function bedStatusLabel(status: BedStatus) {
  switch (status) {
    case "available":
      return "Available";
    case "occupied":
      return "Occupied";
    case "maintenance":
      return "Maintenance";
    case "inactive":
      return "Inactive";
  }
}

function bedStatusClasses(status: BedStatus) {
  switch (status) {
    case "available":
      return "bg-emerald-50 text-emerald-700";
    case "occupied":
      return "bg-slate-100 text-slate-700";
    case "maintenance":
      return "bg-rose-50 text-rose-700";
    case "inactive":
      return "bg-slate-100 text-slate-500";
  }
}

export default function RoomDetailsPanel({
  room,
  beds,
  onClose,
}: {
  room: Room | null;
  beds: RoomBed[];
  onClose: () => void;
}) {
  const supabase = createClient();

  const [status, setStatus] =
    useState<RoomStatus>("active");

  const [genderRule, setGenderRule] =
    useState<RoomGenderRule>("any");

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!room) return;

    setStatus(room.status);
    setGenderRule(room.gender_rule);
    setMessage("");
  }, [room]);

  if (!room) {
    return null;
  }

  const hasStatusChange = status !== room.status;
  const hasGenderChange =
    genderRule !== room.gender_rule;

  const hasChanges =
    hasStatusChange || hasGenderChange;

  async function saveChanges() {
    if (!room) return;

    if (!hasChanges) {
      setMessage("No changes to save.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      if (hasStatusChange) {
        const { error } = await supabase.rpc(
          "admin_set_room_status",
          {
            p_room_id: room.id,
            p_status: status,
          }
        );

        if (error) {
          throw new Error(error.message);
        }
      }

      if (hasGenderChange) {
        const { error } = await supabase.rpc(
          "admin_set_room_gender_rule",
          {
            p_room_id: room.id,
            p_gender_rule: genderRule,
          }
        );

        if (error) {
          throw new Error(error.message);
        }
      }

      setMessage("Room updated successfully.");

      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Failed to update room."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50">
      {/* BACKDROP */}

      <button
        type="button"
        aria-label="Close room details"
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm"
      />

      {/* PANEL */}

      <aside className="absolute right-0 top-0 flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        {/* HEADER */}

        <div className="border-b border-slate-100 px-6 py-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#173f35] text-white">
                <DoorOpen className="h-5 w-5" />
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold tracking-tight text-slate-950">
                    {room.room_code}
                  </h2>

                  <span
                    className={[
                      "inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide",
                      statusClasses(room.status),
                    ].join(" ")}
                  >
                    {statusLabel(room.status)}
                  </span>
                </div>

                <p className="mt-1 text-sm text-slate-500">
                  {room.block} · Floor {room.floor} · Room{" "}
                  {room.room_number}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* CONTENT */}

        <div className="flex-1 overflow-y-auto">
          <div className="space-y-6 p-6">

            {/* ROOM OVERVIEW */}

            <section>
              <div className="mb-3 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#173f35]" />

                <h3 className="text-sm font-bold text-slate-950">
                  Room properties
                </h3>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    Block
                  </p>

                  <p className="mt-1 font-bold text-slate-900">
                    {room.block}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    Floor
                  </p>

                  <p className="mt-1 font-bold text-slate-900">
                    {room.floor}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    Capacity
                  </p>

                  <p className="mt-1 font-bold text-slate-900">
                    {room.capacity} beds
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    Occupancy
                  </p>

                  <p className="mt-1 font-bold text-slate-900">
                    {room.occupied}/{room.capacity}
                  </p>
                </div>
              </div>
            </section>

            {/* EDITABLE SETTINGS */}

            <section className="rounded-2xl border border-slate-200 p-5">
              <div className="mb-5">
                <h3 className="font-bold text-slate-950">
                  Editable settings
                </h3>

                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Changes are processed through protected
                  administrative controls.
                </p>
              </div>

              {/* GENDER RULE */}

              <label className="block text-sm font-semibold text-slate-800">
                Gender rule
              </label>

              <select
                value={genderRule}
                onChange={(event) =>
                  setGenderRule(
                    event.target.value as RoomGenderRule
                  )
                }
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none transition focus:border-[#173f35] focus:ring-2 focus:ring-[#173f35]/10"
              >
                <option value="any">
                  No gender restriction
                </option>

                <option value="male_only">
                  Male only
                </option>

                <option value="female_only">
                  Female only
                </option>
              </select>

              {/* STATUS */}

              <label className="mt-5 block text-sm font-semibold text-slate-800">
                Room status
              </label>

              <select
                value={status}
                onChange={(event) =>
                  setStatus(
                    event.target.value as RoomStatus
                  )
                }
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none transition focus:border-[#173f35] focus:ring-2 focus:ring-[#173f35]/10"
              >
                <option value="active">
                  Active
                </option>

                <option value="reserved">
                  Reserved
                </option>

                <option value="maintenance">
                  Maintenance
                </option>

                <option value="inactive">
                  Inactive
                </option>
              </select>

              {message && (
                <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700">
                  {message}
                </div>
              )}

              <button
                type="button"
                onClick={saveChanges}
                disabled={saving || !hasChanges}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#173f35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#12352d] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Save className="h-4 w-4" />

                {saving
                  ? "Saving changes..."
                  : "Save changes"}
              </button>
            </section>

            {/* SYSTEM PROPERTIES */}

            <section>
              <div className="mb-3 flex items-center gap-2">
                <Lock className="h-4 w-4 text-slate-400" />

                <h3 className="text-sm font-bold text-slate-950">
                  System properties
                </h3>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs leading-5 text-slate-500">
                  Room code, block, floor, room number and
                  capacity are system-controlled and cannot be
                  edited from this panel.
                </p>
              </div>
            </section>

            {/* BEDS */}

            <section>
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BedDouble className="h-4 w-4 text-[#173f35]" />

                  <h3 className="text-sm font-bold text-slate-950">
                    Beds
                  </h3>
                </div>

                <span className="text-xs font-semibold text-slate-500">
                  {beds.length} total
                </span>
              </div>

              <div className="space-y-2">
                {beds.map((bed) => (
                  <div
                    key={bed.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-white px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="grid h-9 w-9 place-items-center rounded-lg bg-slate-50">
                        <BedDouble className="h-4 w-4 text-slate-500" />
                      </div>

                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {bed.bed_code}
                        </p>

                        <p className="text-[11px] text-slate-400">
                          Bed status
                        </p>
                      </div>
                    </div>

                    <span
                      className={[
                        "rounded-full px-2.5 py-1 text-[10px] font-bold",
                        bedStatusClasses(bed.status),
                      ].join(" ")}
                    >
                      {bedStatusLabel(bed.status)}
                    </span>
                  </div>
                ))}

                {beds.length === 0 && (
                  <div className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
                    No beds found for this room.
                  </div>
                )}
              </div>
            </section>

            {/* OCCUPANCY SUMMARY */}

            <section className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-emerald-50 p-4">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />

                  <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-600">
                    Available
                  </p>
                </div>

                <p className="mt-2 text-2xl font-bold text-emerald-700">
                  {room.available}
                </p>
              </div>

              <div className="rounded-xl bg-slate-100 p-4">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-slate-500" />

                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    Occupied
                  </p>
                </div>

                <p className="mt-2 text-2xl font-bold text-slate-800">
                  {room.occupied}
                </p>
              </div>
            </section>
          </div>
        </div>
      </aside>
    </div>
  );
}