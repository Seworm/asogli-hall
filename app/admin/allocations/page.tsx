import { createClient } from "@/lib/supabase/server";
import AllocationControlPanel from "./AllocationControlPanel";
import TransferAllocation from "./TransferAllocation";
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

export default async function AdminAllocationsPage() {
  const supabase = await createClient();

  const [
    { data: allocations, error: allocationsError },
    { data: unallocated, error: unallocatedError },
  ] = await Promise.all([
    supabase.rpc("admin_allocations"),
    supabase.rpc("admin_unallocated_students", {
      p_search: null,
    }),
  ]);

  if (allocationsError) {
    return (
      <ErrorBox
        message={`Failed to load allocations: ${allocationsError.message}`}
      />
    );
  }

  if (unallocatedError) {
    return (
      <ErrorBox
        message={`Failed to load unallocated students: ${unallocatedError.message}`}
      />
    );
  }

  const allocationRows =
    (allocations ?? []) as Allocation[];

  const unallocatedRows =
    (unallocated ?? []) as UnallocatedStudent[];

  const activeAllocations = allocationRows.filter(
    (allocation) => allocation.status === "active"
  );

  const male = activeAllocations.filter(
    (allocation) => allocation.gender === "male"
  ).length;

  const female = activeAllocations.filter(
    (allocation) => allocation.gender === "female"
  ).length;

  return (
    <div className="space-y-8">
      <section>
        <h2 className="text-2xl font-bold">
          Allocation Management
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Allocate, transfer and cancel student bed assignments.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Active allocations"
          value={activeAllocations.length}
        />

        <Stat
          label="Unallocated students"
          value={unallocatedRows.length}
        />

        <Stat label="Male" value={male} />

        <Stat label="Female" value={female} />
      </section>

      <AllocationControlPanel
        initialAllocations={activeAllocations}
        initialUnallocated={unallocatedRows}
      />
      <TransferAllocation
  allocations={activeAllocations}
/>
    </div>
  );
}

function Stat({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-xl border bg-white p-5">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </div>

      <div className="mt-2 text-3xl font-bold">
        {value}
      </div>
    </div>
  );
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
      {message}
    </div>
  );
}