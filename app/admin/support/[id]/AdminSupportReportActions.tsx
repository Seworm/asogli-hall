"use client";

import { useState, useEffect, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { CheckCircle2, Loader2, ArrowLeft } from "lucide-react";

type AdminProblemReportHistory = {
  history_id: string;
  old_status: string | null;
  new_status: string;
  changed_by: string | null;
  note: string | null;
  created_at: string;
};

const STATUS_LABELS: Record<string, string> = {
  submitted: "Submitted",
  acknowledged: "Acknowledged",
  in_progress: "In Progress",
  resolved: "Resolved",
  closed: "Closed",
};

const STATUS_OPTIONS = [
  { value: "submitted", label: "Submitted" },
  { value: "acknowledged", label: "Acknowledged" },
  { value: "in_progress", label: "In Progress" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
] as const;

function statusClasses(status: string) {
  switch (status) {
    case "resolved":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";
    case "closed":
      return "bg-slate-100 text-slate-700 ring-slate-200";
    case "in_progress":
      return "bg-blue-50 text-blue-700 ring-blue-200";
    case "acknowledged":
      return "bg-amber-50 text-amber-700 ring-amber-200";
    default:
      return "bg-orange-50 text-orange-700 ring-orange-200";
  }
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function AdminSupportReportActions({
  reportId,
  currentStatus,
  onRefresh,
}: {
  reportId: string;
  currentStatus: string;
  onRefresh: () => void;
}) {
  const router = useRouter();
  const supabase = createClient();

  const [history, setHistory] = useState<AdminProblemReportHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [resolution, setResolution] = useState("");
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState("");

  useEffect(() => {
    supabase
      .rpc("admin_problem_report_history", { p_report_id: reportId })
      .then(({ data, error }) => {
        if (!error) {
          setHistory((data ?? []) as AdminProblemReportHistory[]);
        }
        setLoading(false);
      });
  }, [reportId, supabase]);

  const handleStatusChange = async (newStatus: string) => {
    const { error } = await supabase.rpc("admin_update_problem_report_status", {
      p_report_id: reportId,
      p_new_status: newStatus,
      p_note: null,
    });

    if (error) {
      alert(error.message);
      return;
    }

    onRefresh();
    router.refresh();
  };

  const handleResolve = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setResolveError("");

    if (resolution.trim().length < 3) {
      setResolveError("Resolution must be at least 3 characters.");
      return;
    }

    setResolving(true);

    const { error } = await supabase.rpc("admin_resolve_problem_report", {
      p_report_id: reportId,
      p_resolution: resolution.trim(),
    });

    if (error) {
      setResolveError(error.message);
      setResolving(false);
      return;
    }

    setResolution("");
    onRefresh();
    router.refresh();
  };

  const handleClose = async () => {
    const { error } = await supabase.rpc("admin_update_problem_report_status", {
      p_report_id: reportId,
      p_new_status: "closed",
      p_note: "Closed by administrator",
    });

    if (error) {
      alert(error.message);
      return;
    }

    onRefresh();
    router.refresh();
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <h3 className="text-sm font-bold text-slate-900">Admin Actions</h3>

      <div className="mt-4 space-y-3">
        <div>
          <label
            htmlFor="status-select"
            className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Update Status
          </label>
          <select
            id="status-select"
            defaultValue={currentStatus}
            onChange={(e) => handleStatusChange(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {currentStatus !== "resolved" && currentStatus !== "closed" && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="text-xs font-semibold text-emerald-900">Resolve Report</p>
            <form onSubmit={handleResolve} className="mt-3 space-y-2">
              {resolveError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {resolveError}
                </div>
              )}
              <textarea
                value={resolution}
                onChange={(e) => setResolution(e.target.value)}
                rows={3}
                placeholder="Describe how the issue was resolved..."
                className="w-full resize-y rounded-xl border border-slate-300 px-4 py-3 text-sm leading-6 text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
                disabled={resolving}
              />
              <button
                type="submit"
                disabled={resolving || resolution.trim().length < 3}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {resolving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Resolving...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Mark as Resolved
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {(currentStatus === "resolved" || currentStatus === "in_progress") && (
          <button
            type="button"
            onClick={handleClose}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-100 transition"
          >
            Close Report
          </button>
        )}

        {currentStatus === "closed" && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">
            This report is closed. No further actions available.
          </div>
        )}
      </div>

      <div className="mt-6 border-t border-slate-200 pt-5">
        <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">Status History</h4>
        {loading ? (
          <div className="mt-3 space-y-2">
            <div className="h-8 bg-slate-100 animate-pulse rounded" />
            <div className="h-8 bg-slate-100 animate-pulse rounded" />
          </div>
        ) : history.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No status history recorded.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {history.map((item) => (
              <div
                key={item.history_id}
                className="flex items-start gap-3 rounded-xl bg-slate-50 p-3"
              >
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600">
                  <ArrowLeft className="h-3 w-3" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-slate-500">
                      {formatDate(item.created_at)}
                    </span>
                    {item.old_status && (
                      <>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusClasses(
                            item.old_status,
                          )}`}
                        >
                          {STATUS_LABELS[item.old_status] ?? item.old_status}
                        </span>
                        <span className="text-slate-400">→</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusClasses(
                            item.new_status,
                          )}`}
                        >
                          {STATUS_LABELS[item.new_status] ?? item.new_status}
                        </span>
                      </>
                    )} else {
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusClasses(
                          item.new_status,
                        )}`}
                      >
                        {STATUS_LABELS[item.new_status] ?? item.new_status}
                      </span>
                    }
                  </div>
                  {item.note && (
                    <p className="mt-1 text-xs text-slate-600">{item.note}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}