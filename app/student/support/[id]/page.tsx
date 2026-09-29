import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  LifeBuoy,
  MapPin,
} from "lucide-react";
import StudentProblemMessageForm from "./StudentProblemMessageForm";
import LiveReportSync from "@/components/LiveReportSync";

type ProblemReportMessage = {
  message_id: string;
  report_id: string;
  sender_id: string | null;
  sender_role: string | null;
  message: string;
  created_at: string;
};

type ProblemReport = {
  report_id: string;
  report_number: string | null;
  category: string;
  priority: string;
  subject: string;
  description: string | null;
  status: string;
  resolution: string | null;
  block_code: string | null;
  room_number: string | number | null;
  bed_number: string | number | null;
  created_at: string;
  updated_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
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

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default async function StudentProblemReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [
    { data: report, error: reportError },
    { data: messages, error: messageError },
  ] = await Promise.all([
    supabase.rpc("my_problem_report", {
      p_report_id: id,
    }),
    supabase.rpc("my_problem_report_messages", {
      p_report_id: id,
    }),
  ]);

  if (reportError) {
    throw new Error(reportError.message);
  }

  if (messageError) {
    throw new Error(messageError.message);
  }

  const currentReport = (
    Array.isArray(report) ? report[0] : report
  ) as ProblemReport | null;

  if (!currentReport) {
    notFound();
  }

  const reportMessages = (messages ?? []) as ProblemReportMessage[];

  const canReply = currentReport.status !== "closed";

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-4 sm:px-6">
          <Link
            href="/student/support"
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

          <LiveReportSync reportId={currentReport.report_id} />
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <div className="flex flex-wrap gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${statusClasses(
                    currentReport.status,
                  )}`}
                >
                  {STATUS_LABELS[currentReport.status] ??
                    currentReport.status}
                </span>

                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  {PRIORITY_LABELS[currentReport.priority] ??
                    currentReport.priority}
                </span>

                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  {CATEGORY_LABELS[currentReport.category] ??
                    currentReport.category}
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

          {currentReport.block_code &&
            currentReport.room_number !== null &&
            currentReport.bed_number !== null && (
              <div className="mt-6 flex items-start gap-3 rounded-2xl bg-slate-50 p-4">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" />

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Accommodation
                  </p>

                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {currentReport.block_code} · Room{" "}
                    {currentReport.room_number} · Bed{" "}
                    {currentReport.bed_number}
                  </p>
                </div>
              </div>
            )}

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

        <section className="mt-6 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Conversation
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Keep communication about this problem here.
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
              reportMessages.map((message: ProblemReportMessage) => {
                const studentMessage = message.sender_role === "student";

                return (
                  <div
                    key={message.message_id}
                    className={`flex ${
                      studentMessage ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-2xl rounded-2xl px-4 py-3 ${
                        studentMessage
                          ? "bg-slate-900 text-white"
                          : "bg-slate-100 text-slate-800"
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between gap-4">
                        <span className="text-xs font-bold">
                          {studentMessage ? "You" : "Hall Administration"}
                        </span>

                        <span
                          className={`text-[11px] ${
                            studentMessage
                              ? "text-slate-400"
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

          {canReply ? (
            <div className="mt-6 border-t border-slate-200 pt-6">
              <StudentProblemMessageForm
                reportId={currentReport.report_id}
              />
            </div>
          ) : (
            <div className="mt-6 rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">
              This report is closed and can no longer receive messages.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
