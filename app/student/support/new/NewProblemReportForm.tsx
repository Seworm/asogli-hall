"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AlertCircle, Loader2, Send } from "lucide-react";

const categories = [
  ["allocation", "Allocation"],
  ["room_bed", "Room / Bed"],
  ["water_plumbing", "Water / Plumbing"],
  ["electricity", "Electricity"],
  ["furniture", "Furniture"],
  ["cleaning_sanitation", "Cleaning / Sanitation"],
  ["security", "Security"],
  ["roommate", "Roommate"],
  ["access_account", "Access / Account"],
  ["maintenance", "Maintenance"],
  ["urgent", "Urgent"],
  ["other", "Other"],
];

export default function NewProblemReportForm() {
  const router = useRouter();
  const supabase = createClient();

  const [category, setCategory] = useState("room_bed");
  const [priority, setPriority] = useState("normal");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (subject.trim().length < 3) {
      setError("Please provide a clear subject.");
      return;
    }

    if (description.trim().length < 10) {
      setError("Please provide more detail about the problem.");
      return;
    }

    setSubmitting(true);

    const { data, error: rpcError } = await supabase.rpc(
      "create_problem_report",
      {
        p_category: category,
        p_priority: priority,
        p_subject: subject.trim(),
        p_description: description.trim(),
      },
    );

    if (rpcError) {
      setError(rpcError.message);
      setSubmitting(false);
      return;
    }

    const report = Array.isArray(data) ? data[0] : data;

    if (!report?.report_id) {
      setError("The report was submitted, but no report ID was returned.");
      setSubmitting(false);
      return;
    }

    router.push(`/student/support/${report.report_id}`);
    router.refresh();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
    >
      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      <div className="space-y-6">
        <div>
          <label
            htmlFor="category"
            className="mb-2 block text-sm font-semibold text-slate-800"
          >
            Category
          </label>

          <select
            id="category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            disabled={submitting}
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
          >
            {categories.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="priority"
            className="mb-2 block text-sm font-semibold text-slate-800"
          >
            Priority
          </label>

          <select
            id="priority"
            value={priority}
            onChange={(event) => setPriority(event.target.value)}
            disabled={submitting}
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
          >
            <option value="normal">Normal</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>

          <p className="mt-2 text-xs text-slate-500">
            Use Urgent only for problems requiring immediate attention.
          </p>
        </div>

        <div>
          <label
            htmlFor="subject"
            className="mb-2 block text-sm font-semibold text-slate-800"
          >
            Subject
          </label>

          <input
            id="subject"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            maxLength={160}
            disabled={submitting}
            placeholder="e.g. No water in my room"
            className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
          />

          <p className="mt-2 text-right text-xs text-slate-400">
            {subject.length}/160
          </p>
        </div>

        <div>
          <label
            htmlFor="description"
            className="mb-2 block text-sm font-semibold text-slate-800"
          >
            Description
          </label>

          <textarea
            id="description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={5000}
            rows={7}
            disabled={submitting}
            placeholder="Describe what happened, where it is happening, and any useful details..."
            className="w-full resize-y rounded-xl border border-slate-300 px-4 py-3 text-sm leading-6 text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
          />

          <p className="mt-2 text-right text-xs text-slate-400">
            {description.length}/5000
          </p>
        </div>
      </div>

      <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={() => router.back()}
          disabled={submitting}
          className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          Cancel
        </button>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Submitting...
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              Submit Report
            </>
          )}
        </button>
      </div>
    </form>
  );
}