"use client";

import { useRouter, useSearchParams } from "next/navigation";

export default function AuditFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const entity = searchParams.get("entity") ?? "";
  const action = searchParams.get("action") ?? "";

  function updateFilter(
    key: string,
    value: string
  ) {
    const params = new URLSearchParams(searchParams.toString());

    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }

    router.push(`/admin/audit?${params.toString()}`);
  }

  function clearFilters() {
    router.push("/admin/audit");
  }

  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-end">
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Entity
        </label>

        <select
          value={entity}
          onChange={(event) =>
            updateFilter(
              "entity",
              event.target.value
            )
          }
          className="mt-1 rounded-lg border bg-white px-3 py-2.5 text-sm"
        >
          <option value="">All entities</option>
          <option value="allocation">Allocation</option>
          <option value="student">Student</option>
          <option value="bed">Bed</option>
          <option value="room">Room</option>
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Action
        </label>

        <select
          value={action}
          onChange={(event) =>
            updateFilter(
              "action",
              event.target.value
            )
          }
          className="mt-1 rounded-lg border bg-white px-3 py-2.5 text-sm"
        >
          <option value="">All actions</option>
          <option value="allocate">Allocate</option>
          <option value="transfer">Transfer</option>
          <option value="cancel">Cancel</option>
          <option value="set_gender">
            Set Gender
          </option>
          <option value="set_room_status">
            Set Room Status
          </option>
          <option value="set_bed_status">
            Set Bed Status
          </option>
        </select>
      </div>

      {(entity || action) && (
        <button
          type="button"
          onClick={clearFilters}
          className="rounded-lg border bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-50"
        >
          Clear filters
        </button>
      )}
    </div>
  );
}