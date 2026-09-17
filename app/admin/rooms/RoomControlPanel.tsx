"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type RoomStatus =
  | "active"
  | "reserved"
  | "maintenance"
  | "inactive";

type BedStatus =
  | "available"
  | "occupied"
  | "maintenance"
  | "inactive";

type RoomGenderRule =
  | "any"
  | "male_only"
  | "female_only";

type Room = {
  id: string;
  room_code: string;
  status: RoomStatus;
  gender_rule: RoomGenderRule;
};

type Bed = {
  id: string;
  bed_code: string;
  status: BedStatus;
};

export default function RoomControlPanel({
  rooms,
  beds,
}: {
  rooms: Room[];
  beds: Bed[];
}) {
  const supabase = createClient();

  const [roomId, setRoomId] = useState("");
  const [roomStatus, setRoomStatus] =
    useState<RoomStatus>("active");

  const [roomGenderRule, setRoomGenderRule] =
    useState<RoomGenderRule>("any");

  const [bedId, setBedId] = useState("");
  const [bedStatus, setBedStatus] =
    useState<BedStatus>("available");

  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");

  async function updateRoom() {
    if (!roomId) {
      setMessage("Select a room.");
      return;
    }

    setWorking(true);
    setMessage("");

    const { error } = await supabase.rpc(
      "admin_set_room_status",
      {
        p_room_id: roomId,
        p_status: roomStatus,
      }
    );

    setWorking(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage("Room status updated.");
    window.location.reload();
  }

  async function updateRoomGenderRule() {
    if (!roomId) {
      setMessage("Select a room.");
      return;
    }

    setWorking(true);
    setMessage("");

    const { error } = await supabase.rpc(
      "admin_set_room_gender_rule",
      {
        p_room_id: roomId,
        p_gender_rule: roomGenderRule,
      }
    );

    setWorking(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage("Room gender rule updated.");
    window.location.reload();
  }

  async function updateBed() {
    if (!bedId) {
      setMessage("Select a bed.");
      return;
    }

    setWorking(true);
    setMessage("");

    const { error } = await supabase.rpc(
      "admin_set_bed_status",
      {
        p_bed_id: bedId,
        p_status: bedStatus,
      }
    );

    setWorking(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage("Bed status updated.");
    window.location.reload();
  }

  return (
    <section className="rounded-2xl border bg-white">
      <div className="border-b p-6">
        <h3 className="text-lg font-bold">
          Administrative controls
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          Change room and bed operational settings through the
          protected allocation system.
        </p>
      </div>

      <div className="grid gap-8 p-6 lg:grid-cols-2">

        {/* ================================================== */}
        {/* ROOM CONTROL */}
        {/* ================================================== */}

        <div className="rounded-xl border p-5">
          <h4 className="font-bold">
            Room controls
          </h4>

          <p className="mt-1 text-sm text-slate-500">
            Manage room availability and gender eligibility.
            Existing occupants are protected by the allocation system.
          </p>

          {/* ROOM SELECT */}

          <label className="mt-5 block text-sm font-semibold">
            Room
          </label>

          <select
            value={roomId}
            onChange={(event) => {
              const selectedId = event.target.value;

              setRoomId(selectedId);

              const selectedRoom = rooms.find(
                (room) => room.id === selectedId
              );

              setRoomGenderRule(
                selectedRoom?.gender_rule ?? "any"
              );

              if (selectedRoom) {
                setRoomStatus(selectedRoom.status);
              }
            }}
            className="mt-2 w-full rounded-lg border px-3 py-3 text-sm"
          >
            <option value="">
              Select room
            </option>

            {rooms.map((room) => (
              <option
                key={room.id}
                value={room.id}
              >
                {room.room_code} · {room.status}
              </option>
            ))}
          </select>

          {/* ROOM STATUS */}

          <div className="mt-6 border-t pt-6">
            <h5 className="font-semibold">
              Room status
            </h5>

            <p className="mt-1 text-sm text-slate-500">
              Occupied rooms cannot be made unavailable.
            </p>

            <label className="mt-4 block text-sm font-semibold">
              New status
            </label>

            <select
              value={roomStatus}
              onChange={(event) =>
                setRoomStatus(
                  event.target.value as RoomStatus
                )
              }
              className="mt-2 w-full rounded-lg border px-3 py-3 text-sm"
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

            <button
              type="button"
              onClick={updateRoom}
              disabled={working || !roomId}
              className="mt-5 w-full rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white disabled:opacity-40"
            >
              {working
                ? "Updating..."
                : "Update room status"}
            </button>
          </div>

          {/* ROOM GENDER RULE */}

          <div className="mt-8 border-t pt-6">
            <h5 className="font-semibold">
              Room gender rule
            </h5>

            <p className="mt-1 text-sm text-slate-500">
              Controls which student genders may be allocated
              to this room.
            </p>

            <label className="mt-4 block text-sm font-semibold">
              Gender rule
            </label>

            <select
              value={roomGenderRule}
              onChange={(event) =>
                setRoomGenderRule(
                  event.target.value as RoomGenderRule
                )
              }
              className="mt-2 w-full rounded-lg border px-3 py-3 text-sm"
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

            <button
              type="button"
              onClick={updateRoomGenderRule}
              disabled={working || !roomId}
              className="mt-5 w-full rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-40"
            >
              {working
                ? "Updating..."
                : "Update gender rule"}
            </button>
          </div>
        </div>

        {/* ================================================== */}
        {/* BED CONTROL */}
        {/* ================================================== */}

        <div className="rounded-xl border p-5">
          <h4 className="font-bold">
            Bed status
          </h4>

          <p className="mt-1 text-sm text-slate-500">
            Occupied beds must be handled through allocation
            cancellation or transfer.
          </p>

          <label className="mt-5 block text-sm font-semibold">
            Bed
          </label>

          <select
            value={bedId}
            onChange={(event) =>
              setBedId(event.target.value)
            }
            className="mt-2 w-full rounded-lg border px-3 py-3 text-sm"
          >
            <option value="">
              Select bed
            </option>

            {beds.map((bed) => (
              <option
                key={bed.id}
                value={bed.id}
              >
                {bed.bed_code} · {bed.status}
              </option>
            ))}
          </select>

          <label className="mt-4 block text-sm font-semibold">
            New status
          </label>

          <select
            value={bedStatus}
            onChange={(event) =>
              setBedStatus(
                event.target.value as BedStatus
              )
            }
            className="mt-2 w-full rounded-lg border px-3 py-3 text-sm"
          >
            <option value="available">
              Available
            </option>

            <option value="maintenance">
              Maintenance
            </option>

            <option value="inactive">
              Inactive
            </option>
          </select>

          <button
            type="button"
            onClick={updateBed}
            disabled={working || !bedId}
            className="mt-5 w-full rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white disabled:opacity-40"
          >
            {working
              ? "Updating..."
              : "Update bed"}
          </button>
        </div>
      </div>

      {/* ================================================== */}
      {/* MESSAGE */}
      {/* ================================================== */}

      {message && (
        <div className="border-t bg-slate-50 px-6 py-4 text-sm font-medium">
          {message}
        </div>
      )}
    </section>
  );
}