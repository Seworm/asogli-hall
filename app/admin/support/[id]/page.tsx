import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ArrowLeft, CheckCircle2, Clock3, LifeBuoy, MapPin, AlertCircle, XCircle } from "lucide-react";
import Link from "next/link";
import AdminProblemMessageForm from "./AdminProblemMessageForm";
import AdminSupportReportActions from "./AdminSupportReportActions";
import LiveReportSync from "@/components/LiveReportSync";

type AdminProblemReportMessage = {
  message_id: string;
  sender_id: string | null;
  sender_role: string | null;
  message: string;
  created_at: string;
};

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
      return <CheckCircle2 className="h-5 w-5 text-emerald-600" />;
    case "closed":
      return <XCircle className="h-5 w-5 text-slate-500" />;
    case "in_progress":
      return <Clock3 className="h-5 w-5 text-blue-600" />;
    case "acknowledged":
      return <AlertCircle className="h-5 w-5 text-amber-600" />;
    default:
      return <AlertCircle className="h-5 w-5 text-orange-600" />;
  }
}

export default async function AdminSupportReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: messages, error: messageError } = await supabase.rpc(
    "admin_problem_report_messages",
    { p_report_id: id },
  );

  const { data: reportData, error: reportFetchError } = await supabase.rpc(
    "admin_problem_reports",
  );

  if (reportFetchError) {
    throw new Error(reportFetchError.message);
  }

  if (messageError) {
    throw new Error(messageError.message);
  }

  const allReports = (reportData ?? []) as AdminProblemReport[];
  const currentReport = allReports.find((r) => r.report_id === id);

  if (!currentReport) {
    notFound();
  }

  const reportMessages = (messages ?? []) as AdminProblemReportMessage[];

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-4 sm:px-6">
          <Link
            href="/admin/support"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Back to support centre"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>

          <div className="flex-1">
            <p className="font-mono text-xs font-bold text-slate-500">
              {currentReport.report_number ?? "Report"}
            </p>

            <h1 className="text-lg font-bold text-slate-900">
              Problem Report
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <LiveReportSync reportId={currentReport.report_id} />
            <StatusIcon status={currentReport.status} />
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${statusClasses(
                currentReport.status,
              )}`}
            >
              {STATUS_LABELS[currentReport.status] ?? currentReport.status}
            </span>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-6">
            <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <div className="flex flex-wrap gap-2">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${statusClasses(
                        currentReport.status,
                      )}`}
                    >
                      {STATUS_LABELS[currentReport.status] ?? currentReport.status}
                    </span>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${priorityClasses(
                        currentReport.priority,
                      )}`}
                    >
                      {PRIORITY_LABELS[currentReport.priority] ?? currentReport.priority}
                    </span>

                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                      {CATEGORY_LABELS[currentReport.category] ?? currentReport.category}
                    </span>
                  </div>

                  <h2 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
                    {currentReport.subject}
                  </h2>

                  <p className="mt-2 text-sm text-slate-500">
                    Submitted {formatDate(currentReport.created_at)}
                  </p>
                </div>

                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100">
                  <LifeBuoy className="h-6 w-6 text-slate-700" />
                </div>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Student
                  </p>
                  <p className="mt-1 font-bold text-slate-900">
                    {currentReport.student_number} &middot; {currentReport.student_name}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    Level {currentReport.level} &middot; {currentReport.programme}
                    {currentReport.gender && ` &middot; ${currentReport.gender}`}
                  </p>
                </div>

                {currentReport.block_code &&
                  currentReport.room_number !== null &&
                  currentReport.bed_number !== null && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Accommodation
                      </p>
                      <p className="mt-1 font-bold text-slate-900">
                        {currentReport.block_code} &middot; Room{" "}
                        {currentReport.room_number} &middot; Bed{" "}
                        {currentReport.bed_number}
                      </p>
                    </div>
                  )}
              </div>

              <div className="mt-6">
                <h3 className="text-sm font-bold text-slate-900">
                  Problem Description
                </h3>

                <div className="mt-3 whitespace-pre-wrap rounded-2xl bg-slate-50 p-5 text-sm leading-7 text-slate-700">
                  {currentReport.description || "No description provided."}
                </div>
              </div>

              {currentReport.resolution && (
                <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />

                    <h3 className="text-sm font-bold text-emerald-900">
                      Resolution
                    </h3>
                  </div>

                  <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-emerald-800">
                    {currentReport.resolution}
                  </p>
                </div>
              )}
            </section>

            <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Conversation
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Communication thread for this report.
                  </p>
                </div>

                <Clock3 className="h-5 w-5 text-slate-400" />
              </div>

              <div className="mt-6 space-y-4">
                {reportMessages.length === 0 ? (
                  <div className="rounded-2xl bg-slate-50 p-6 text-center text-sm text-slate-500">
                    No messages yet.
                  </div>
                ) : (
                  reportMessages.map((message) => {
                    const isAdmin = message.sender_role === "admin";
                    const isStudent = message.sender_role === "student";

                    return (
                      <div
                        key={message.message_id}
                        className={`flex ${isStudent ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-2xl rounded-2xl px-4 py-3 ${
                            isStudent
                              ? "bg-slate-900 text-white"
                              : isAdmin
                              ? "bg-blue-50 text-slate-800 border border-blue-100"
                              : "bg-slate-100 text-slate-800"
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between gap-4">
                            <span className="text-xs font-bold">
                              {isStudent
                                ? "Student"
                                : isAdmin
                                ? "Hall Administration"
                                : "System"}
                            </span>

                            <span
                              className={`text-[11px] ${
                                isStudent
                                  ? "text-slate-400"
                                  : isAdmin
                                  ? "text-blue-600"
                                  : "text-slate-500"
                              }`}
                            >
                              {formatDate(message.created_at)}
                            </span>
                          </div>

                          <p className="whitespace-pre-wrap text-sm leading-6">
                            {message.message}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="mt-6 border-t border-slate-200 pt-6">
                <AdminProblemMessageForm reportId={currentReport.report_id} />
              </div>
            </section>
          </div>

          <aside>
            <AdminSupportReportActions
              reportId={currentReport.report_id}
              currentStatus={currentReport.status}
            />
          </aside>
        </div>
      </div>
    </main>
  );
}