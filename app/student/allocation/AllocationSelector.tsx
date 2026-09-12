"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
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

function bedAcceptsGender(
  bed: Bed,
  gender: "male" | "female" | null
) {
  if (!gender) return false;

  if (bed.room_gender_rule === "any") {
    return true;
  }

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

export default function AllocationSelector({
  beds,
  studentId,
  studentGender,
}: Props) {
  const router = useRouter();

  const [selectedBed, setSelectedBed] = useState<Bed | null>(null);
  const [allocating, setAllocating] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  /*
   * Client-side defence:
   *
   * Never render a bed whose room rule conflicts with the student's gender.
   *
   * The database RPC remains the authoritative security check.
   */
  const compatibleBeds = useMemo(() => {
    return beds.filter((bed) =>
      bedAcceptsGender(bed, studentGender)
    );
  }, [beds, studentGender]);

  const grouped = useMemo(() => {
    const blocks = new Map<
      string,
      {
        code: string;
        name: string;
        floors: Map<string, Map<string, Bed[]>>;
      }
    >();

    for (const bed of compatibleBeds) {
      if (!blocks.has(bed.block_code)) {
        blocks.set(bed.block_code, {
          code: bed.block_code,
          name: bed.block_name,
          floors: new Map(),
        });
      }

      const block = blocks.get(bed.block_code)!;

      if (!block.floors.has(bed.room_number)) {
        block.floors.set(
          bed.room_number,
          new Map()
        );
      }

      const room = block.floors.get(bed.room_number)!;

      if (!room.has(bed.room_id)) {
        room.set(bed.room_id, []);
      }

      room.get(bed.room_id)!.push(bed);
    }

    return Array.from(blocks.values());
  }, [compatibleBeds]);

  async function allocateSelectedBed() {
    if (!selectedBed) {
      return;
    }

    if (!studentGender) {
      setError(
        "Your gender must be recorded before a bed can be allocated."
      );
      return;
    }

    /*
     * Re-check the selected bed against the student's gender
     * immediately before submitting.
     */
    if (!bedAcceptsGender(selectedBed, studentGender)) {
      setSelectedBed(null);
      setError(
        "This bed is not compatible with your accommodation category."
      );
      return;
    }

    const confirmed = window.confirm(
      `Allocate ${selectedBed.block_code} room ${selectedBed.room_number}, bed ${selectedBed.bed_number}?`
    );

    if (!confirmed) {
      return;
    }

    setAllocating(true);
    setError("");
    setSuccess("");

    try {
      const supabase = createClient();

      const { data, error: rpcError } =
        await supabase.rpc("allocate_bed", {
          p_student_id: studentId,
          p_bed_id: selectedBed.bed_id,
          p_notes: null,
        });

      if (rpcError) {
        /*
         * This is expected when another student wins
         * a race for the same bed.
         */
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

      /*
       * Refresh the server component.
       *
       * The allocation page will now detect the active
       * allocation and display it instead of the selector.
       */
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

  if (!studentGender) {
    return (
      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-8">
        <h3 className="text-lg font-semibold text-amber-950">
          Gender information required
        </h3>

        <p className="mt-2 text-sm leading-6 text-amber-800">
          You must complete your student profile before selecting
          accommodation.
        </p>

        <button
          type="button"
          onClick={() => router.push("/student/profile")}
          className="mt-5 rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Complete profile
        </button>
      </section>
    );
  }

  if (compatibleBeds.length === 0) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h3 className="text-lg font-semibold text-slate-950">
          No compatible beds available
        </h3>

        <p className="mt-2 text-sm leading-6 text-slate-600">
          There are currently no available beds compatible with your
          accommodation category.
        </p>
      </section>
    );
  }

  return (
    <div>
      {error && (
        <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-5">
          <p className="font-semibold text-red-950">
            Allocation failed
          </p>

          <p className="mt-1 text-sm leading-6 text-red-800">
            {error}
          </p>
        </div>
      )}

      {success && (
        <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <p className="font-semibold text-emerald-950">
            {success}
          </p>
        </div>
      )}

      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-slate-950">
            Select a bed
          </p>

          <p className="mt-1 text-sm text-slate-500">
            Select an available bed compatible with your accommodation
            category.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full border border-slate-300 bg-white" />
            Available
          </span>

          <span className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-slate-950" />
            Selected
          </span>
        </div>
      </div>

      <div className="space-y-8">
        {grouped.map((block) => (
          <section
            key={block.code}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="mb-6 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                  Block
                </p>

                <h3 className="mt-1 text-2xl font-bold text-slate-950">
                  {block.name}
                </h3>
              </div>

              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                {Array.from(block.floors.values()).reduce(
                  (total, rooms) =>
                    total +
                    Array.from(rooms.values()).reduce(
                      (roomTotal, roomBeds) =>
                        roomTotal + roomBeds.length,
                      0
                    ),
                  0
                )}{" "}
                beds
              </span>
            </div>

            <div className="space-y-6">
              {Array.from(block.floors.entries())
                .sort(
                  ([a], [b]) =>
                    Number(a) - Number(b)
                )
                .map(([roomNumber, rooms]) => (
                  <div key={roomNumber}>
                    <div className="mb-3 flex items-center gap-3">
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        Room
                      </span>

                      <span className="font-semibold text-slate-950">
                        {roomNumber}
                      </span>
                    </div>

                    {Array.from(rooms.values()).map(
                      (roomBeds) => {
                        const rule =
                          roomBeds[0]?.room_gender_rule;

                        return (
                          <div
                            key={roomBeds[0]?.room_id}
                            className="mb-4 rounded-xl border border-slate-100 bg-slate-50 p-4"
                          >
                            <div className="mb-3 flex items-center justify-between">
                              <span className="text-xs font-medium text-slate-500">
                                Room {roomNumber}
                              </span>

                              {rule !== "any" && (
                                <span className="rounded-full bg-slate-200 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-700">
                                  {rule.replace("_", " ")}
                                </span>
                              )}
                            </div>

                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                              {[...roomBeds]
                                .sort(
                                  (a, b) =>
                                    a.bed_number -
                                    b.bed_number
                                )
                                .map((bed) => {
                                  const selected =
                                    selectedBed?.bed_id ===
                                    bed.bed_id;

                                  return (
                                    <button
                                      key={bed.bed_id}
                                      type="button"
                                      disabled={allocating}
                                      onClick={() =>
                                        setSelectedBed(
                                          bed
                                        )
                                      }
                                      className={[
                                        "rounded-xl border px-4 py-4 text-left transition",
                                        selected
                                          ? "border-slate-950 bg-slate-950 text-white"
                                          : "border-slate-200 bg-white text-slate-950 hover:border-slate-400",
                                        allocating
                                          ? "cursor-not-allowed opacity-60"
                                          : "",
                                      ].join(" ")}
                                    >
                                      <span className="block text-xs font-medium opacity-70">
                                        Bed
                                      </span>

                                      <span className="mt-1 block text-lg font-bold">
                                        {bed.bed_number}
                                      </span>
                                    </button>
                                  );
                                })}
                            </div>
                          </div>
                        );
                      }
                    )}
                  </div>
                ))}
            </div>
          </section>
        ))}
      </div>

      {selectedBed && (
        <div className="sticky bottom-4 mt-8 rounded-2xl border border-slate-300 bg-white p-5 shadow-xl">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Selected Bed
              </p>

              <p className="mt-1 text-lg font-bold text-slate-950">
                {selectedBed.block_name} · Room{" "}
                {selectedBed.room_number} · Bed{" "}
                {selectedBed.bed_number}
              </p>

              <p className="mt-1 text-sm capitalize text-slate-500">
                Student category: {studentGender}
              </p>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setSelectedBed(null)}
                disabled={allocating}
                className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={allocateSelectedBed}
                disabled={allocating}
                className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {allocating
                  ? "Allocating..."
                  : "Confirm allocation"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}