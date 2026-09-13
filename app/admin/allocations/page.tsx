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

  const allocationRows = (allocations ?? []) as Allocation[];
  const unallocatedRows = (unallocated ?? []) as UnallocatedStudent[];

  /*
   * admin_allocations() should already return only active allocations.
   *
   * We still filter here defensively so the UI never treats historical
   * cancelled/transferred records as current allocations.
   */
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
      {/* =========================================================
          PAGE HEADER
      ========================================================= */}
      <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />

            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-600">
              Allocation Console
            </span>
          </div>

          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            Allocation Management
          </h2>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Manage student bed assignments, allocate unassigned students,
            transfer existing allocations and resolve accommodation issues.
          </p>
        </div>

        <div className="w-fit rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            Current status
          </div>

          <div className="mt-1.5 flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-40" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            </span>

            <span className="text-sm font-semibold text-slate-700">
              System active
            </span>
          </div>
        </div>
      </section>

      {/* =========================================================
          OVERVIEW
      ========================================================= */}
      <section>
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Allocation Overview
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            Current accommodation allocation status.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat
            label="Active allocations"
            value={activeAllocations.length}
            description="Students currently assigned"
            icon={<AllocationIcon />}
          />

          <Stat
            label="Unallocated students"
            value={unallocatedRows.length}
            description="Students awaiting accommodation"
            icon={<UsersIcon />}
            alert={unallocatedRows.length > 0}
          />

          <Stat
            label="Male"
            value={male}
            description="Active male allocations"
            icon={<MaleIcon />}
          />

          <Stat
            label="Female"
            value={female}
            description="Active female allocations"
            icon={<FemaleIcon />}
          />
        </div>
      </section>

      {/* =========================================================
          MAIN ALLOCATION WORKSPACE
      ========================================================= */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 bg-slate-50/70 px-6 py-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold text-slate-950">
                  Allocation Workspace
                </h3>

                <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                  Live
                </span>
              </div>

              <p className="mt-1 text-sm text-slate-500">
                Allocate unassigned students and manage existing assignments.
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="font-medium text-slate-700">
                {activeAllocations.length}
              </span>
              active allocations
            </div>
          </div>
        </div>

        <div className="p-6">
          <AllocationControlPanel
            initialAllocations={activeAllocations}
            initialUnallocated={unallocatedRows}
          />
        </div>
      </section>

      {/* =========================================================
          TRANSFER WORKSPACE
      ========================================================= */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 bg-slate-50/70 px-6 py-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <TransferIcon />
            </div>

            <div>
              <h3 className="text-base font-semibold text-slate-950">
                Transfer Allocation
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                Move an allocated student from their current bed to another
                available bed.
              </p>
            </div>
          </div>
        </div>

        <div className="p-6">
          <TransferAllocation
  initialAllocations={activeAllocations}
  initialUnallocated={unallocatedRows}
/>
        </div>
      </section>
    </div>
  );
}

/* ===============================================================
   STAT CARD
================================================================ */

function Stat({
  label,
  value,
  description,
  icon,
  alert = false,
}: {
  label: string;
  value: number;
  description: string;
  icon: React.ReactNode;
  alert?: boolean;
}) {
  return (
    <div
      className={[
        "group rounded-2xl border bg-white p-5 shadow-sm transition-all duration-200",
        "hover:-translate-y-0.5 hover:shadow-md",
        alert ? "border-amber-200" : "border-slate-200",
      ].join(" ")}
    >
      <div className="flex items-start justify-between">
        <div
          className={[
            "flex h-10 w-10 items-center justify-center rounded-xl",
            alert
              ? "bg-amber-50 text-amber-600"
              : "bg-slate-100 text-slate-600",
          ].join(" ")}
        >
          {icon}
        </div>

        <div
          className={[
            "rounded-full px-2 py-1 text-[10px] font-semibold uppercase tracking-wide",
            alert
              ? "bg-amber-50 text-amber-600"
              : "bg-slate-50 text-slate-400",
          ].join(" ")}
        >
          {alert ? "Attention" : "Active"}
        </div>
      </div>

      <div className="mt-5">
        <div className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
          {label}
        </div>

        <div className="mt-1 text-3xl font-bold tracking-tight text-slate-950">
          {value}
        </div>

        <p className="mt-2 text-xs leading-5 text-slate-500">
          {description}
        </p>
      </div>
    </div>
  );
}

/* ===============================================================
   ERROR BOX
================================================================ */

function ErrorBox({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-600">
          <ErrorIcon />
        </div>

        <div>
          <h3 className="text-sm font-semibold text-red-900">
            Unable to load allocation data
          </h3>

          <p className="mt-1 text-sm leading-6 text-red-700">
            {message}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ===============================================================
   ICONS
================================================================ */

function AllocationIcon() {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 10h18" />
      <path d="M8 5v14" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function MaleIcon() {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="10" cy="14" r="5" />
      <path d="M15 9l5-5" />
      <path d="M15 4h5v5" />
      <path d="M10 9V4" />
    </svg>
  );
}

function FemaleIcon() {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="8" r="5" />
      <path d="M12 13v8" />
      <path d="M9 18h6" />
    </svg>
  );
}

function TransferIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M17 3l4 4-4 4" />
      <path d="M3 7h18" />
      <path d="M7 21l-4-4 4-4" />
      <path d="M21 17H3" />
    </svg>
  );
}

function ErrorIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </svg>
  );
}