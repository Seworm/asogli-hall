import {
  Activity,
  BedDouble,
  Building2,
  CheckCircle2,
  CircleDot,
  DoorOpen,
  Layers3,
  ShieldCheck,
  Users,
  Wrench,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import RoomControlPanel from "./RoomControlPanel";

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

type RoomControl = {
  id: string;
  room_code: string;
  status: RoomStatus;
  gender_rule: "any" | "male_only" | "female_only";
};

type BedControl = {
  id: string;
  bed_code: string;
  status: BedStatus;
};

type RoomInventory = {
  id: string;
  room_code: string;
  block: string;
  floor: string;
  room_number: string;
  capacity: number;
  gender_rule: "any" | "male_only" | "female_only";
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

function genderLabel(
  rule: RoomInventory["gender_rule"]
) {
  switch (rule) {
    case "male_only":
      return "Male only";
    case "female_only":
      return "Female only";
    default:
      return "Any";
  }
}

function occupancyPercent(room: RoomInventory) {
  if (!room.capacity) return 0;
  return Math.round((room.occupied / room.capacity) * 100);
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

function StatCard({
  icon: Icon,
  label,
  value,
  detail,
  tone = "default",
}: {
  icon: typeof Building2;
  label: string;
  value: number;
  detail: string;
  tone?: "default" | "green" | "gold" | "blue";
}) {
  const toneClasses = {
    default: "bg-slate-100 text-slate-700",
    green: "bg-emerald-50 text-emerald-700",
    gold: "bg-[#f8f2df] text-[#8a6c18]",
    blue: "bg-sky-50 text-sky-700",
  };

  return (
    <div className="card card-hover relative overflow-hidden p-5">
      <div className="absolute -right-8 -top-8 h-24 w-24 rounded-full bg-slate-50" />

      <div className="relative flex items-start justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
            {label}
          </p>

          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-950">
            {value}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            {detail}
          </p>
        </div>

        <div
          className={[
            "grid h-11 w-11 place-items-center rounded-2xl",
            toneClasses[tone],
          ].join(" ")}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

function InventoryRoomCard({
  room,
}: {
  room: RoomInventory;
}) {
  const percentage = occupancyPercent(room);

  return (
    <div className="group rounded-2xl border border-slate-200 bg-white p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-200/50">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#173f35] text-white">
            <DoorOpen className="h-5 w-5" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold tracking-tight text-slate-950">
                {room.room_code}
              </h3>

              <span
                className={[
                  "inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                  statusClasses(room.status),
                ].join(" ")}
              >
                {statusLabel(room.status)}
              </span>
            </div>

            <p className="mt-1 text-xs text-slate-500">
              {room.block} · {floorLabel(room.floor)} floor · Room{" "}
              {room.room_number}
            </p>
          </div>
        </div>

        <div className="text-right">
          <p className="text-lg font-bold text-slate-950">
            {room.occupied}/{room.capacity}
          </p>

          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            occupied
          </p>
        </div>
      </div>

      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-medium text-slate-500">
            Occupancy
          </span>

          <span className="font-bold text-slate-700">
            {percentage}%
          </span>
        </div>

        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-[#173f35] transition-all"
            style={{
              width: `${Math.min(percentage, 100)}%`,
            }}
          />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-slate-50 px-3 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Available
          </p>
          <p className="mt-1 font-bold text-emerald-700">
            {room.available}
          </p>
        </div>

        <div className="rounded-xl bg-slate-50 px-3 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Capacity
          </p>
          <p className="mt-1 font-bold text-slate-800">
            {room.capacity}
          </p>
        </div>

        <div className="rounded-xl bg-slate-50 px-3 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Rule
          </p>
          <p className="mt-1 truncate text-xs font-bold text-slate-800">
            {genderLabel(room.gender_rule)}
          </p>
        </div>
      </div>
    </div>
  );
}

export default async function AdminRoomsPage() {
  const supabase = await createClient();

  const [
    { data: roomRows, error: roomsError },
    { data: bedRows, error: bedsError },
  ] = await Promise.all([
    supabase
      .from("rooms")
      .select(
        `
          id,
          room_code,
          floor,
          room_number,
          capacity,
          gender_rule,
          status,
          blocks (
            code,
            name
          )
        `
      )
      .order("room_code"),

    supabase
      .from("beds")
      .select("id, bed_code, status, room_id")
      .order("bed_code"),
  ]);

  if (roomsError) {
    throw new Error(
      `Failed to load rooms: ${roomsError.message}`
    );
  }

  if (bedsError) {
    throw new Error(
      `Failed to load beds: ${bedsError.message}`
    );
  }

  const rooms = roomRows ?? [];
  const beds = bedRows ?? [];

  const inventory: RoomInventory[] = rooms.map((room) => {
    const roomBeds = beds.filter(
      (bed) => bed.room_id === room.id
    );

    const occupied = roomBeds.filter(
      (bed) => bed.status === "occupied"
    ).length;

    const available = roomBeds.filter(
      (bed) => bed.status === "available"
    ).length;

    const block = Array.isArray(room.blocks)
      ? room.blocks[0]
      : room.blocks;

    return {
      id: room.id,
      room_code: room.room_code,
      block: block?.code ?? "Unknown",
      floor: room.floor,
      room_number: room.room_number,
      capacity: room.capacity,
      gender_rule: room.gender_rule,
      status: room.status,
      occupied,
      available,
    };
  });

  const controlRooms: RoomControl[] = inventory.map(
  (room) => ({
    id: room.id,
    room_code: room.room_code,
    status: room.status,
    gender_rule: room.gender_rule,
  })
);

  const controlBeds: BedControl[] = beds.map((bed) => ({
    id: bed.id,
    bed_code: bed.bed_code,
    status: bed.status,
  }));

  const totalRooms = inventory.length;
  const totalBeds = beds.length;

  const availableBeds = beds.filter(
    (bed) => bed.status === "available"
  ).length;

  const occupiedBeds = beds.filter(
    (bed) => bed.status === "occupied"
  ).length;

  const unavailableBeds =
    totalBeds - availableBeds - occupiedBeds;

  const activeRooms = inventory.filter(
    (room) => room.status === "active"
  ).length;

  const maintenanceRooms = inventory.filter(
    (room) => room.status === "maintenance"
  ).length;

  const reservedRooms = inventory.filter(
    (room) => room.status === "reserved"
  ).length;

  const inactiveRooms = inventory.filter(
    (room) => room.status === "inactive"
  ).length;

  const occupancyRate =
    totalBeds > 0
      ? Math.round((occupiedBeds / totalBeds) * 100)
      : 0;

  const availabilityRate =
    totalBeds > 0
      ? Math.round((availableBeds / totalBeds) * 100)
      : 0;

  const blockSummary = ["DOME", "AHOE", "HLIHA", "BANKOE"].map(
    (block) => {
      const blockRooms = inventory.filter(
        (room) => room.block === block
      );

      const blockBeds = blockRooms.reduce(
        (sum, room) => sum + room.capacity,
        0
      );

      const blockOccupied = blockRooms.reduce(
        (sum, room) => sum + room.occupied,
        0
      );

      const blockAvailable = blockRooms.reduce(
        (sum, room) => sum + room.available,
        0
      );

      return {
        block,
        rooms: blockRooms.length,
        beds: blockBeds,
        occupied: blockOccupied,
        available: blockAvailable,
        occupancy:
          blockBeds > 0
            ? Math.round(
                (blockOccupied / blockBeds) * 100
              )
            : 0,
      };
    }
  );

  return (
    <div className="space-y-7 pb-10">
      {/* HERO */}
      <section className="relative overflow-hidden rounded-[2rem] bg-[#102e27] px-6 py-7 text-white shadow-xl shadow-[#173f35]/10 sm:px-8 lg:px-10">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -right-24 -top-28 h-80 w-80 rounded-full border border-white/10" />
          <div className="absolute -right-8 -top-12 h-56 w-56 rounded-full border border-[#c8a951]/20" />
          <div className="absolute bottom-[-120px] left-[35%] h-64 w-64 rounded-full border border-white/5" />

          <svg
            viewBox="0 0 500 220"
            className="absolute bottom-0 right-0 h-full w-[55%] max-w-[620px] opacity-20"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M80 190V91L250 25l170 66v99"
              stroke="#ffffff"
              strokeWidth="2"
            />
            <path
              d="M125 190V110h250v80"
              stroke="#ffffff"
              strokeWidth="2"
            />
            <path
              d="M168 190v-50h45v50M287 190v-50h45v50"
              stroke="#c8a951"
              strokeWidth="2"
            />
            <path
              d="M45 91 250 8l205 83"
              stroke="#c8a951"
              strokeWidth="2"
            />
            <path
              d="M115 110h270M115 136h270M115 162h270"
              stroke="#ffffff"
              strokeWidth="1"
              strokeDasharray="5 7"
            />
          </svg>
        </div>

        <div className="relative z-10 max-w-3xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white/75 backdrop-blur">
            <Activity className="h-3.5 w-3.5 text-[#c8a951]" />
            Accommodation operations
          </div>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Room Management
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-white/65 sm:text-base">
            Monitor the complete Asogli Hall room and bed
            inventory, identify capacity pressure, and control
            operational status from one place.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <div className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-white/80">
              <Building2 className="h-4 w-4 text-[#c8a951]" />
              {totalRooms} rooms
            </div>

            <div className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-white/80">
              <BedDouble className="h-4 w-4 text-[#c8a951]" />
              {totalBeds} beds
            </div>

            <div className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-white/80">
              <ShieldCheck className="h-4 w-4 text-[#c8a951]" />
              {occupancyRate}% occupied
            </div>
          </div>
        </div>
      </section>

      {/* KPI GRID */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Building2}
          label="Total rooms"
          value={totalRooms}
          detail={`${activeRooms} operational`}
          tone="default"
        />

        <StatCard
          icon={BedDouble}
          label="Total beds"
          value={totalBeds}
          detail={`${availabilityRate}% currently available`}
          tone="gold"
        />

        <StatCard
          icon={Users}
          label="Occupied beds"
          value={occupiedBeds}
          detail={`${occupancyRate}% hall occupancy`}
          tone="green"
        />

        <StatCard
          icon={CheckCircle2}
          label="Available beds"
          value={availableBeds}
          detail={`${unavailableBeds} unavailable`}
          tone="blue"
        />
      </section>

      {/* CAPACITY COMMAND BAR */}
      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Layers3 className="h-5 w-5 text-[#173f35]" />
                <h2 className="font-bold tracking-tight text-slate-950">
                  Capacity command centre
                </h2>
              </div>

              <p className="mt-1 text-xs text-slate-500">
                Current operational distribution of hall inventory.
              </p>
            </div>

            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
              <CircleDot className="h-3.5 w-3.5" />
              System inventory live
            </div>
          </div>
        </div>

        <div className="grid gap-6 p-6 lg:grid-cols-[1fr_280px]">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                Overall occupancy
              </span>

              <span className="text-sm font-bold text-slate-900">
                {occupiedBeds} / {totalBeds}
              </span>
            </div>

            <div className="h-4 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#173f35]"
                style={{
                  width: `${Math.min(
                    occupancyRate,
                    100
                  )}%`,
                }}
              />
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  Occupied
                </p>
                <p className="mt-1 text-lg font-bold text-slate-900">
                  {occupiedBeds}
                </p>
              </div>

              <div className="rounded-xl bg-emerald-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-600">
                  Available
                </p>
                <p className="mt-1 text-lg font-bold text-emerald-700">
                  {availableBeds}
                </p>
              </div>

              <div className="rounded-xl bg-amber-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-amber-600">
                  Reserved
                </p>
                <p className="mt-1 text-lg font-bold text-amber-700">
                  {reservedRooms}
                </p>
              </div>

              <div className="rounded-xl bg-rose-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-rose-600">
                  Unavailable
                </p>
                <p className="mt-1 text-lg font-bold text-rose-700">
                  {unavailableBeds}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#f7f8fc] p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400">
              Room operations
            </p>

            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Operational
                </span>
                <span className="font-bold text-slate-900">
                  {activeRooms}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  Reserved
                </span>
                <span className="font-bold text-slate-900">
                  {reservedRooms}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-rose-500" />
                  Maintenance
                </span>
                <span className="font-bold text-slate-900">
                  {maintenanceRooms}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-slate-400" />
                  Inactive
                </span>
                <span className="font-bold text-slate-900">
                  {inactiveRooms}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BLOCK OVERVIEW */}
      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8a6c18]">
              Hall structure
            </p>

            <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-950">
              Block overview
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Capacity and occupancy by accommodation block.
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {blockSummary.map((block) => (
            <div
              key={block.block}
              className="card card-hover overflow-hidden p-5"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    Block
                  </p>

                  <h3 className="mt-1 text-2xl font-bold tracking-tight text-[#173f35]">
                    {block.block}
                  </h3>
                </div>

                <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#f8f2df] text-[#8a6c18]">
                  <Building2 className="h-5 w-5" />
                </div>
              </div>

              <div className="mt-5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-500">
                    Occupancy
                  </span>

                  <span className="font-bold text-slate-900">
                    {block.occupancy}%
                  </span>
                </div>

                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#173f35]"
                    style={{
                      width: `${Math.min(
                        block.occupancy,
                        100
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-2">
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-slate-400">
                    Rooms
                  </p>
                  <p className="mt-1 font-bold text-slate-900">
                    {block.rooms}
                  </p>
                </div>

                <div>
                  <p className="text-[10px] uppercase tracking-wide text-slate-400">
                    Occupied
                  </p>
                  <p className="mt-1 font-bold text-slate-900">
                    {block.occupied}
                  </p>
                </div>

                <div>
                  <p className="text-[10px] uppercase tracking-wide text-slate-400">
                    Free
                  </p>
                  <p className="mt-1 font-bold text-emerald-700">
                    {block.available}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ROOM INVENTORY */}
      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <DoorOpen className="h-5 w-5 text-[#173f35]" />
                <h2 className="font-bold tracking-tight text-slate-950">
                  Room inventory
                </h2>
              </div>

              <p className="mt-1 text-xs text-slate-500">
                Live room-level occupancy, capacity and gender
                restrictions.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                {activeRooms} operational
              </span>

              <span className="rounded-full bg-amber-50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-amber-700">
                {reservedRooms} reserved
              </span>

              <span className="rounded-full bg-rose-50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-rose-700">
                {maintenanceRooms} maintenance
              </span>
            </div>
          </div>
        </div>

        {inventory.length > 0 ? (
          <>
            {/* Desktop table */}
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
                        className="transition-colors hover:bg-slate-50/70"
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

            {/* Mobile/tablet cards */}
            <div className="grid gap-3 p-4 lg:hidden sm:grid-cols-2">
              {inventory.map((room) => (
                <InventoryRoomCard
                  key={room.id}
                  room={room}
                />
              ))}
            </div>
          </>
        ) : (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">
              <Building2 className="h-6 w-6" />
            </div>

            <h3 className="mt-4 font-bold text-slate-900">
              No rooms found
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              The accommodation inventory is currently empty.
            </p>
          </div>
        )}
      </section>

      {/* CONTROLS */}
      <section>
        <div className="mb-4">
          <div className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-[#173f35]" />
            <h2 className="text-xl font-bold tracking-tight text-slate-950">
              Operational controls
            </h2>
          </div>

          <p className="mt-1 text-sm text-slate-500">
            Manage room and bed operational status. Database
            authorization remains authoritative.
          </p>
        </div>

        <RoomControlPanel
          rooms={controlRooms}
          beds={controlBeds}
        />
      </section>
    </div>
  );
}