import { createClient } from "@/lib/supabase/server";
import AuditFilters from "./AuditFilters";

type AuditLog = {
  id: string;
  actor_id: string | null;
  actor_name: string | null;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(date));
}

function formatAction(action: string) {
  return action
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatEntity(entity: string) {
  return entity
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getMetadataValue(
  metadata: Record<string, unknown> | null,
  key: string
) {
  if (!metadata) {
    return null;
  }

  const value = metadata[key];

  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "object") {
    return JSON.stringify(value);
  }

  return String(value);
}

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{
    entity?: string;
    action?: string;
  }>;
}) {
  const supabase = await createClient();

  const params = await searchParams;

  const entityFilter = params.entity || null;
  const actionFilter = params.action || null;

  const { data, error } = await supabase.rpc("admin_audit_logs", {
    p_entity_type: entityFilter,
    p_action: actionFilter,
    p_limit: 100,
  });

  const logs = (data ?? []) as AuditLog[];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Audit Trail
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Administrative activity and changes recorded by the
          Asogli Hall system.
        </p>

        <div className="mt-5">
          <AuditFilters />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700">
          Failed to load audit logs: {error.message}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Records loaded
          </div>

          <div className="mt-2 text-3xl font-bold">
            {logs.length}
          </div>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Latest activity
          </div>

          <div className="mt-2 text-sm font-semibold">
            {logs.length > 0
              ? formatDate(logs[0].created_at)
              : "No activity"}
          </div>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            System status
          </div>

          <div className="mt-2 text-sm font-semibold text-green-700">
            Audit logging active
          </div>
        </div>
      </section>

      <section className="rounded-xl border bg-white">
        <div className="border-b px-6 py-5">
          <h2 className="font-bold">
            Activity history
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            The latest 100 administrative records are displayed.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3">Administrator</th>
                <th className="px-6 py-3">Action</th>
                <th className="px-6 py-3">Entity</th>
                <th className="px-6 py-3">Entity ID</th>
                <th className="px-6 py-3">Details</th>
              </tr>
            </thead>

            <tbody className="divide-y">
              {logs.map((log) => {
                const oldData = getMetadataValue(
                  log.metadata,
                  "old_data"
                );

                const newData = getMetadataValue(
                  log.metadata,
                  "new_data"
                );

                return (
                  <tr
                    key={log.id}
                    className="align-top hover:bg-slate-50"
                  >
                    <td className="whitespace-nowrap px-6 py-4 text-xs text-slate-500">
                      {formatDate(log.created_at)}
                    </td>

                    <td className="px-6 py-4">
                      <div className="font-semibold">
                        {log.actor_name ?? "System / Unknown"}
                      </div>

                      {log.actor_email && (
                        <div className="mt-1 text-xs text-slate-500">
                          {log.actor_email}
                        </div>
                      )}
                    </td>

                    <td className="px-6 py-4">
                      <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">
                        {formatAction(log.action)}
                      </span>
                    </td>

                    <td className="px-6 py-4">
                      {formatEntity(log.entity_type)}
                    </td>

                    <td className="px-6 py-4">
                      <span className="font-mono text-xs text-slate-500">
                        {log.entity_id ?? "—"}
                      </span>
                    </td>

                    <td className="max-w-[420px] px-6 py-4">
                      {oldData || newData ? (
                        <div className="space-y-2 text-xs">
                          {oldData && (
                            <div>
                              <span className="font-semibold text-slate-600">
                                Previous:
                              </span>{" "}
                              <span className="break-all text-slate-500">
                                {oldData}
                              </span>
                            </div>
                          )}

                          {newData && (
                            <div>
                              <span className="font-semibold text-slate-600">
                                New:
                              </span>{" "}
                              <span className="break-all text-slate-500">
                                {newData}
                              </span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">
                          No additional details
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}

              {logs.length === 0 && !error && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-12 text-center text-sm text-slate-500"
                  >
                    No audit activity has been recorded yet.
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