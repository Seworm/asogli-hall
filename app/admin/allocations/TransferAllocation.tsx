"use client";

import { useState } from "react";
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

    if (!nextBlock || !gender) {
      return;
    }

    setLoadingBeds(true);

    const { data, error: rpcError } =
      await supabase.rpc("available_beds", {
        p_block_code: nextBlock,
        p_gender: gender,
      });

    setLoadingBeds(false);

    if (rpcError) {
      setError(rpcError.message);
      return;
    }

    setBeds((data ?? []) as Bed[]);
  }

  async function transfer() {
    if (!selected) {
      setError("Select an allocation.");
      return;
    }

    if (!selectedBed) {
      setError("Select the new bed.");
      return;
    }

    if (selectedBed === selected.bed_id) {
      setError(
        "The new bed must be different from the current bed."
      );
      return;
    }

    const confirmed = window.confirm(
      `Transfer ${selected.student_name} from ${selected.block_code}-${selected.room_number} Bed ${selected.bed_number}?`
    );

    if (!confirmed) {
      return;
    }

    setTransferring(true);
    setMessage("");
    setError("");

    const { error: rpcError } =
      await supabase.rpc("transfer_allocation", {
        p_allocation_id: selected.allocation_id,
        p_new_bed_id: selectedBed,
        p_notes: "Admin transfer",
      });

    setTransferring(false);

    if (rpcError) {
      setError(rpcError.message);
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
  }

  return (
    <section className="rounded-xl border bg-white">
      <div className="border-b px-6 py-5">
        <h3 className="font-bold">
          Transfer Allocation
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          Move a student from their current bed to another
          compatible available bed.
        </p>
      </div>

      <div className="grid gap-6 p-6 lg:grid-cols-2">
        <div>
          <label className="text-sm font-semibold">
            Current allocations
          </label>

          <div className="mt-3 max-h-80 overflow-y-auto rounded-lg border">
            {allocations.length === 0 ? (
              <div className="p-4 text-sm text-slate-500">
                No active allocations.
              </div>
            ) : (
              allocations.map((allocation) => (
                <button
                  key={allocation.allocation_id}
                  type="button"
                  onClick={() => {
                    setSelected(allocation);
                    setBlock("");
                    setBeds([]);
                    setSelectedBed("");
                    setMessage("");
                    setError("");
                  }}
                  className={`block w-full border-b p-4 text-left last:border-b-0 hover:bg-slate-50 ${
                    selected?.allocation_id ===
                    allocation.allocation_id
                      ? "bg-slate-100"
                      : ""
                  }`}
                >
                  <div className="font-semibold">
                    {allocation.student_name}
                  </div>

                  <div className="mt-1 text-xs text-slate-500">
                    {allocation.student_number}
                  </div>

                  <div className="mt-2 text-sm">
                    Current:{" "}
                    <span className="font-semibold">
                      {allocation.block_code}-
                      {allocation.room_number} · Bed{" "}
                      {allocation.bed_number}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div>
          <div className="rounded-lg border bg-slate-50 p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Selected student
            </div>

            {selected ? (
              <>
                <div className="mt-2 font-bold">
                  {selected.student_name}
                </div>

                <div className="mt-1 text-sm text-slate-600">
                  {selected.student_number}
                </div>

                <div className="mt-2 text-sm">
                  Current bed:{" "}
                  <span className="font-semibold">
                    {selected.block_code}-
                    {selected.room_number} · Bed{" "}
                    {selected.bed_number}
                  </span>
                </div>

                <div className="mt-1 text-sm">
                  Gender:{" "}
                  <span className="font-semibold capitalize">
                    {selected.gender ?? "Unknown"}
                  </span>
                </div>
              </>
            ) : (
              <p className="mt-2 text-sm text-slate-500">
                No allocation selected.
              </p>
            )}
          </div>

          <label className="mt-5 block text-sm font-semibold">
            New block
          </label>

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
            className="mt-2 w-full rounded-lg border px-4 py-3 text-sm disabled:bg-slate-100"
          >
            <option value="">
              Select block
            </option>
            <option value="DOME">Dome</option>
            <option value="AHOE">Ahoe</option>
            <option value="HLIHA">Hliha</option>
            <option value="BANKOE">Bankoe</option>
          </select>

          <label className="mt-5 block text-sm font-semibold">
            New bed
          </label>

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
            className="mt-2 w-full rounded-lg border px-4 py-3 text-sm disabled:bg-slate-100"
          >
            <option value="">
              {loadingBeds
                ? "Loading beds..."
                : beds.length === 0
                ? "No compatible beds available"
                : "Select new bed"}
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

          {message && (
            <div className="mt-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
              {message}
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={
              transferring ||
              !selected ||
              !selectedBed
            }
            onClick={transfer}
            className="mt-5 w-full rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {transferring
              ? "Transferring..."
              : "Transfer allocation"}
          </button>
        </div>
      </div>
    </section>
  );
}