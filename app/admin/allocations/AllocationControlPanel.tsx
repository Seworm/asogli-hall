"use client";

import { useMemo, useState } from "react";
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

type UnallocatedStudent = {
  id: string;
  student_id: string;
  student_name: string;
  level: string;
  programme: string;
  gender: string | null;
  email: string | null;
  activated: boolean;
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

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(date));
}

export default function AllocationControlPanel({
  initialAllocations,
  initialUnallocated,
}: {
  initialAllocations: Allocation[];
  initialUnallocated: UnallocatedStudent[];
}) {
  const router = useRouter();
  const supabase = createClient();

  const [search, setSearch] = useState("");
  const [selectedStudent, setSelectedStudent] =
    useState<UnallocatedStudent | null>(null);

  const [block, setBlock] = useState("");
  const [beds, setBeds] = useState<Bed[]>([]);
  const [selectedBed, setSelectedBed] = useState("");

  const [loadingBeds, setLoadingBeds] = useState(false);
  const [processing, setProcessing] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const filteredUnallocated = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) {
      return initialUnallocated;
    }

    return initialUnallocated.filter((student) =>
      [
        student.student_id,
        student.student_name,
        student.programme,
        student.level,
      ]
        .join(" ")
        .toLowerCase()
        .includes(term)
    );
  }, [initialUnallocated, search]);

  function chooseStudent(student: UnallocatedStudent) {
    setSelectedStudent(student);
    setBlock("");
    setBeds([]);
    setSelectedBed("");
    setMessage("");
    setError("");
  }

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

    const { data, error: rpcError } = await supabase.rpc(
      "available_beds",
      {
        p_block_code: nextBlock,
        p_gender: gender,
      }
    );

    setLoadingBeds(false);

    if (rpcError) {
      setError(rpcError.message);
      return;
    }

    setBeds((data ?? []) as Bed[]);
  }

  async function allocate() {
    if (!selectedStudent) {
      setError("Select a student.");
      return;
    }

    if (!selectedStudent.gender) {
      setError(
        "This student has no recorded gender. Set gender before allocation."
      );
      return;
    }

    if (!selectedBed) {
      setError("Select a bed.");
      return;
    }

    setProcessing(true);
    setMessage("");
    setError("");

    const { error: rpcError } = await supabase.rpc(
      "allocate_bed",
      {
        p_student_id: selectedStudent.id,
        p_bed_id: selectedBed,
        p_notes: "Admin allocation",
      }
    );

    setProcessing(false);

    if (rpcError) {
      setError(rpcError.message);
      return;
    }

    setMessage(
      `${selectedStudent.student_name} has been allocated successfully.`
    );

    setSelectedStudent(null);
    setBeds([]);
    setSelectedBed("");
    setBlock("");

    router.refresh();
  }

  async function cancelAllocation(
    allocationId: string,
    studentName: string
  ) {
    const confirmed = window.confirm(
      `Cancel the allocation for ${studentName}?`
    );

    if (!confirmed) {
      return;
    }

    setProcessing(true);
    setMessage("");
    setError("");

    const { error: rpcError } = await supabase.rpc(
      "cancel_allocation",
      {
        p_allocation_id: allocationId,
        p_reason: "Cancelled by administrator",
      }
    );

    setProcessing(false);

    if (rpcError) {
      setError(rpcError.message);
      return;
    }

    setMessage(
      `Allocation for ${studentName} was cancelled.`
    );

    router.refresh();
  }

  return (
    <div className="space-y-8">
      {message && (
        <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm font-medium text-green-700">
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      <section className="rounded-xl border bg-white">
        <div className="border-b px-6 py-5">
          <h3 className="font-bold">Allocate student</h3>

          <p className="mt-1 text-sm text-slate-500">
            Select an unallocated student, then choose a compatible
            available bed.
          </p>
        </div>

        <div className="grid gap-6 p-6 lg:grid-cols-2">
          <div>
            <label className="text-sm font-semibold">
              Search student
            </label>

            <input
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Student ID, name or programme"
              className="mt-2 w-full rounded-lg border px-4 py-3 text-sm outline-none focus:border-slate-900"
            />

            <div className="mt-3 max-h-80 overflow-y-auto rounded-lg border">
              {filteredUnallocated.length === 0 ? (
                <div className="p-4 text-sm text-slate-500">
                  No unallocated students found.
                </div>
              ) : (
                filteredUnallocated.map((student) => (
                  <button
                    key={student.id}
                    type="button"
                    onClick={() => chooseStudent(student)}
                    className={`block w-full border-b p-4 text-left last:border-b-0 hover:bg-slate-50 ${
                      selectedStudent?.id === student.id
                        ? "bg-slate-100"
                        : ""
                    }`}
                  >
                    <div className="font-semibold">
                      {student.student_name}
                    </div>

                    <div className="mt-1 text-xs text-slate-500">
                      {student.student_id} · Level{" "}
                      {student.level}
                    </div>

                    <div className="mt-1 text-xs">
                      Gender:{" "}
                      <span
                        className={
                          student.gender
                            ? "font-semibold"
                            : "font-semibold text-amber-600"
                        }
                      >
                        {student.gender ?? "Not recorded"}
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

              {selectedStudent ? (
                <>
                  <div className="mt-2 font-bold">
                    {selectedStudent.student_name}
                  </div>

                  <div className="mt-1 text-sm text-slate-600">
                    {selectedStudent.student_id}
                  </div>

                  <div className="mt-2 text-sm">
                    Gender:{" "}
                    {selectedStudent.gender ?? (
                      <span className="font-semibold text-amber-600">
                        Not recorded
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <p className="mt-2 text-sm text-slate-500">
                  No student selected.
                </p>
              )}
            </div>

            <label className="mt-5 block text-sm font-semibold">
              Block
            </label>

            <select
              value={block}
              disabled={
                !selectedStudent ||
                !selectedStudent.gender ||
                loadingBeds
              }
              onChange={(event) =>
                loadBeds(
                  event.target.value,
                  selectedStudent?.gender === "male" ||
                    selectedStudent?.gender === "female"
                    ? selectedStudent.gender
                    : null
                )
              }
              className="mt-2 w-full rounded-lg border px-4 py-3 text-sm disabled:bg-slate-100"
            >
              <option value="">Select block</option>
              <option value="DOME">Dome</option>
              <option value="AHOE">Ahoe</option>
              <option value="HLIHA">Hliha</option>
              <option value="BANKOE">Bankoe</option>
            </select>

            <label className="mt-5 block text-sm font-semibold">
              Available bed
            </label>

            <select
              value={selectedBed}
              disabled={
                !block ||
                loadingBeds ||
                beds.length === 0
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
                  ? "No beds available"
                  : "Select bed"}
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

            <button
              type="button"
              disabled={
                processing ||
                !selectedStudent ||
                !selectedBed
              }
              onClick={allocate}
              className="mt-5 w-full rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {processing
                ? "Processing..."
                : "Allocate bed"}
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-xl border bg-white">
        <div className="border-b px-6 py-5">
          <h3 className="font-bold">Active allocations</h3>

          <p className="mt-1 text-sm text-slate-500">
            Current student-to-bed assignments.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[950px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-6 py-3">Student</th>
                <th className="px-6 py-3">Gender</th>
                <th className="px-6 py-3">Block</th>
                <th className="px-6 py-3">Room</th>
                <th className="px-6 py-3">Bed</th>
                <th className="px-6 py-3">Allocated</th>
                <th className="px-6 py-3"></th>
              </tr>
            </thead>

            <tbody className="divide-y">
              {initialAllocations.map((allocation) => (
                <tr
                  key={allocation.allocation_id}
                  className="hover:bg-slate-50"
                >
                  <td className="px-6 py-4">
                    <div className="font-semibold">
                      {allocation.student_name}
                    </div>

                    <div className="mt-1 text-xs text-slate-500">
                      {allocation.student_number}
                    </div>
                  </td>

                  <td className="px-6 py-4 capitalize">
                    {allocation.gender ?? "Unknown"}
                  </td>

                  <td className="px-6 py-4">
                    {allocation.block_name}
                  </td>

                  <td className="px-6 py-4">
                    {allocation.room_number}
                  </td>

                  <td className="px-6 py-4 font-semibold">
                    {allocation.bed_number}
                  </td>

                  <td className="px-6 py-4 text-xs text-slate-500">
                    {formatDate(allocation.allocated_at)}
                  </td>

                  <td className="px-6 py-4 text-right">
                    <button
                      type="button"
                      disabled={processing}
                      onClick={() =>
                        cancelAllocation(
                          allocation.allocation_id,
                          allocation.student_name
                        )
                      }
                      className="font-semibold text-red-600 hover:underline disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  </td>
                </tr>
              ))}

              {initialAllocations.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-10 text-center text-sm text-slate-500"
                  >
                    No active allocations.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}