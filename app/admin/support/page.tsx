import { createClient } from "@/lib/supabase/server";
import { LifeBuoy, AlertCircle, Clock3, CheckCircle2, XCircle } from "lucide-react";
import Link from "next/link";
import LiveReportsIndicator from "./LiveReportsIndicator";

type AdminProblemReport = {
  report_id: string;
  report_number: string | null;
  student_id: string;
  student_number: string;
  student_name: string;
  level: number;
  programme: string;
  gender: "male" | "female" | null;
  category: string;
  priority: string;
  status: string;
  subject: string;
  description: string;
  resolution: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  closed_at: string | null;
  allocation_id: string | null;
  block_code: string | null;
  room_number: string | number | null;
  bed_number: string | number | null;
};

const CATEGORY_LABELS: Record<string, string> = {
  allocation: "Allocation",
  room_bed: "Room / Bed",
  water_plumbing: "Water / Plumbing",
  electricity: "Electricity",
  furniture: "Furniture",
  cleaning_sanitation: "Cleaning / Sanitation",
  security: "Security",
  roommate: "Roommate",
  access_account: "Access / Account",
  maintenance: "Maintenance",
  urgent: "Urgent",
  other: "Other",
};

const STATUS_LABELS: Record<string, string> = {
  submitted: "Submitted",
  acknowledged: "Acknowledged",
  in_progress: "In Progress",
  resolved: "Resolved",
  closed: "Closed",
};

const PRIORITY_LABELS: Record<string, string> = {
  normal: "Normal",
  high: "High",
  urgent: "Urgent",
};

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

function priorityClasses(priority: string) {
  switch (priority) {
    case "urgent":
      return "bg-red-50 text-red-700 ring-red-200";
    case "high":
      return "bg-orange-50 text-orange-700 ring-orange-200";
    default:
      return "bg-slate-50 text-slate-600 ring-slate-200";
  }
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function StatusIcon({ status }: { status: string }) {
  switch (status) {
    case "resolved":
      return <CheckCircle2 className="h-4 w-4 text-emerald-600" />;
    case "closed":
      return <XCircle className="h-4 w-4 text-slate-500" />;
    case "in_progress":
      return <Clock3 className="h-4 w-4 text-blue-600" />;
    case "acknowledged":
      return <AlertCircle className="h-4 w-4 text-amber-600" />;
    default:
      return <AlertCircle className="h-4 w-4 text-orange-600" />;
  }
}

export default async function AdminSupportPage() {
  const supabase = await createClient();

  const {
    data: reports,
    error,
  } = await supabase.rpc("admin_problem_reports");

  if (error) {
    throw new Error(error.message);
  }

  const allReports = (reports ?? []) as AdminProblemReport[];

  const openReports = allReports.filter(
    (report) => report.status !== "resolved" && report.status !== "closed",
  );

  const urgentReports = allReports.filter(
    (report) => report.priority === "urgent" && report.status !== "closed",
  );

  const resolvedReports = allReports.filter(
    (report) => report.status === "resolved" || report.status === "closed",
  );

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
              Asogli Hall
            </p>

            <h1 className="text-lg font-bold text-slate-900">
              Support Centre
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-sm font-medium text-slate-500 sm:inline">
              {allReports.length} total reports
            </span>
            <LiveReportsIndicator />
            <LifeBuoy className="hidden h-5 w-5 text-slate-400 sm:block" />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <section className="overflow-hidden rounded-3xl bg-slate-900 p-6 text-white shadow-sm sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold">
                <LifeBuoy className="h-4 w-4" />
                Student Problem Reports
              </div>

              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                View and manage all student reports.
              </h2>

              <p className="mt-3 text-sm leading-6 text-slate-300 sm:text-base">
                Track maintenance, allocation, and accommodation issues submitted by students.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="#"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-slate-100"
              >
                <span className="h-2 w-2 rounded-full bg-orange-500" />
                <span>Open: {openReports.length}</span>
              </Link>
              <Link
                href="#"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-slate-100"
              >
                <span className="h-2 w-2 rounded-full bg-red-500" />
                <span>Urgent: {urgentReports.length}</span>
              </Link>
              <Link
                href="#"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-slate-100"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span>Resolved: {resolvedReports.length}</span>
              </Link>
            </div>
          </div>
        </section>

        <section className="mt-8">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                All Reports
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Sorted by priority and status. Click to view and take action.
              </p>
            </div>
          </div>

          {allReports.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100">
                <LifeBuoy className="h-7 w-7 text-slate-500" />
              </div>

              <h3 className="mt-5 text-lg font-bold text-slate-900">
                No reports yet
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                Student problem reports will appear here once submitted.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {allReports.map((report) => (
                <Link
                  key={report.report_id}
                  href={`/admin/support/${report.report_id}`}
                  className="group block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300 hover:shadow-md"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-500">
                          {report.report_number ?? "Report"}
                        </span>

                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${statusClasses(
                            report.status,
                          )}`}
                        >
                          {STATUS_LABELS[report.status] ?? report.status}
                        </span>

                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${priorityClasses(
                            report.priority,
                          )}`}
                        >
                          {PRIORITY_LABELS[report.priority] ?? report.priority}
                        </span>

                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                          {CATEGORY_LABELS[report.category] ?? report.category}
                        </span>
                      </div>

                      <h3 className="mt-3 truncate text-base font-bold text-slate-900">
                        {report.subject}
                      </h3>

                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span>
                          {report.student_number} &middot; {report.student_name}
                        </span>

                        {report.block_code &&
                          report.room_number !== null &&
                          report.bed_number !== null && (
                            <span>
                              {report.block_code} &middot; Room{" "}
                              {report.room_number} &middot; Bed{" "}
                              {report.bed_number}
                            </span>
                          )}

                        <span>{formatDate(report.created_at)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 lg:hidden">
                      <StatusIcon status={report.status} />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}