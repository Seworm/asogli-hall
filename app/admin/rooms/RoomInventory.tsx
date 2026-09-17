"use client";

import { useState } from "react";
import { DoorOpen } from "lucide-react";
import RoomDetailsPanel from "./RoomDetailsPanel";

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

type Bed = {
  id: string;
  bed_code: string;
  status: BedStatus;
  room_id: string;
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

function floorLabel(floor: string) {
  switch (floor) {
    case "1":
      return "Ground";
    case "2":
      return "First";
    case "3":
      return "Second";
    case "4":
      return "Third";
    default:
      return floor;
  }
}

function occupancyPercent(room: Room) {
  if (!room.capacity) return 0;

  return Math.round(
    (room.occupied / room.capacity) * 100
  );
}

export default function RoomInventory({
  inventory,
  beds,
}: {
  inventory: Room[];
  beds: Bed[];
}) {
  const [selectedRoom, setSelectedRoom] =
    useState<Room | null>(null);

  function getRoomBeds(roomId: string) {
    return beds.filter(
      (bed) => bed.room_id === roomId
    );
  }

  return (
    <>
      {/* DESKTOP */}
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[1000px] text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50/80">
            <tr>
              <th className="px-6 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                Room
              </th>

              <th className="px-6 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                Location
              </th>

              <th className="px-6 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                Gender rule
              </th>

              <th className="px-6 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                Capacity
              </th>

              <th className="px-6 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                Occupancy
              </th>

              <th className="px-6 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                Available
              </th>

              <th className="px-6 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                Status
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {inventory.map((room) => {
              const percentage =
                occupancyPercent(room);

              return (
                <tr
                  key={room.id}
                  onClick={() =>
                    setSelectedRoom(room)
                  }
                  className="cursor-pointer transition-colors hover:bg-slate-50"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#f2f4f7] text-[#173f35]">
                        <DoorOpen className="h-4 w-4" />
                      </div>

                      <div>
                        <p className="font-bold text-slate-900">
                          {room.room_code}
                        </p>

                        <p className="text-xs text-slate-400">
                          Room {room.room_number}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-6 py-4">
                    <p className="font-semibold text-slate-700">
                      {room.block}
                    </p>

                    <p className="text-xs text-slate-400">
                      {floorLabel(room.floor)} floor
                    </p>
                  </td>

                  <td className="px-6 py-4">
                    <span className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                      {genderLabel(room.gender_rule)}
                    </span>
                  </td>

                  <td className="px-6 py-4 font-semibold text-slate-700">
                    {room.capacity}
                  </td>

                  <td className="px-6 py-4">
                    <div className="w-32">
                      <div className="mb-1 flex justify-between text-[10px] font-semibold">
                        <span className="text-slate-400">
                          {room.occupied}/{room.capacity}
                        </span>

                        <span className="text-slate-600">
                          {percentage}%
                        </span>
                      </div>

                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-[#173f35]"
                          style={{
                            width: `${Math.min(
                              percentage,
                              100
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  </td>

                  <td className="px-6 py-4">
                    <span className="font-bold text-emerald-700">
                      {room.available}
                    </span>
                  </td>

                  <td className="px-6 py-4">
                    <span
                      className={[
                        "inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide",
                        statusClasses(room.status),
                      ].join(" ")}
                    >
                      {statusLabel(room.status)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* MOBILE */}
      <div className="grid gap-3 p-4 lg:hidden sm:grid-cols-2">
        {inventory.map((room) => {
          const percentage =
            occupancyPercent(room);

          return (
            <button
              type="button"
              key={room.id}
              onClick={() =>
                setSelectedRoom(room)
              }
              className="rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#173f35] text-white">
                    <DoorOpen className="h-5 w-5" />
                  </div>

                  <div>
                    <h3 className="font-bold text-slate-950">
                      {room.room_code}
                    </h3>

                    <p className="mt-1 text-xs text-slate-500">
                      {room.block} ·{" "}
                      {floorLabel(room.floor)} floor
                    </p>
                  </div>
                </div>

                <span
                  className={[
                    "rounded-full border px-2 py-1 text-[10px] font-bold uppercase",
                    statusClasses(room.status),
                  ].join(" ")}
                >
                  {statusLabel(room.status)}
                </span>
              </div>

              <div className="mt-5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">
                    Occupancy
                  </span>

                  <span className="font-bold">
                    {room.occupied}/{room.capacity}
                  </span>
                </div>

                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#173f35]"
                    style={{
                      width: `${Math.min(
                        percentage,
                        100
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">
                  {genderLabel(room.gender_rule)}
                </span>

                <span className="text-xs font-bold text-emerald-700">
                  {room.available} available
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <RoomDetailsPanel
        room={selectedRoom}
        beds={
          selectedRoom
            ? getRoomBeds(selectedRoom.id)
            : []
        }
        onClose={() => setSelectedRoom(null)}
      />
    </>
  );
}