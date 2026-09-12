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

  return (
    <div className="space-y-8">
      {/* HEADER */}

      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Room Management
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Monitor hall inventory and manage room and bed
          operational status.
        </p>
      </div>

      {/* SUMMARY */}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total rooms
          </div>

          <div className="mt-2 text-3xl font-bold">
            {totalRooms}
          </div>
        </div>

        <div className="rounded-2xl border bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total beds
          </div>

          <div className="mt-2 text-3xl font-bold">
            {totalBeds}
          </div>
        </div>

        <div className="rounded-2xl border bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Occupied beds
          </div>

          <div className="mt-2 text-3xl font-bold">
            {occupiedBeds}
          </div>
        </div>

        <div className="rounded-2xl border bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Available beds
          </div>

          <div className="mt-2 text-3xl font-bold">
            {availableBeds}
          </div>

          {unavailableBeds > 0 && (
            <p className="mt-1 text-xs text-slate-500">
              {unavailableBeds} unavailable
            </p>
          )}
        </div>
      </div>

      {/* INVENTORY */}

      <section className="rounded-2xl border bg-white">
        <div className="border-b p-6">
          <h2 className="text-lg font-bold">
            Room inventory
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Current room and bed occupancy across Asogli Hall.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[950px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-6 py-3">Block</th>
                <th className="px-6 py-3">Floor</th>
                <th className="px-6 py-3">Room</th>
                <th className="px-6 py-3">Gender rule</th>
                <th className="px-6 py-3">Capacity</th>
                <th className="px-6 py-3">Occupied</th>
                <th className="px-6 py-3">Available</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>

            <tbody className="divide-y">
              {inventory.map((room) => (
                <tr
                  key={room.id}
                  className="hover:bg-slate-50"
                >
                  <td className="px-6 py-4 font-semibold">
                    {room.block}
                  </td>

                  <td className="px-6 py-4">
                    {room.floor}
                  </td>

                  <td className="px-6 py-4 font-semibold">
                    {room.room_number}
                  </td>

                  <td className="px-6 py-4 capitalize">
                    {room.gender_rule === "male_only"
                      ? "Male only"
                      : room.gender_rule === "female_only"
                      ? "Female only"
                      : "Any"}
                  </td>

                  <td className="px-6 py-4">
                    {room.capacity}
                  </td>

                  <td className="px-6 py-4 font-semibold">
                    {room.occupied}
                  </td>

                  <td className="px-6 py-4">
                    {room.available}
                  </td>

                  <td className="px-6 py-4">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
                        room.status === "active"
                          ? "bg-green-100 text-green-700"
                          : room.status === "reserved"
                          ? "bg-amber-100 text-amber-700"
                          : room.status === "maintenance"
                          ? "bg-red-100 text-red-700"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {room.status}
                    </span>
                  </td>
                </tr>
              ))}

              {inventory.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="px-6 py-10 text-center text-sm text-slate-500"
                  >
                    No rooms found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ADMIN CONTROLS */}

      <RoomControlPanel
        rooms={controlRooms}
        beds={controlBeds}
      />
    </div>
  );
}