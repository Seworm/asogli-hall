"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AlertCircle, Loader2, Send } from "lucide-react";

export default function AdminProblemMessageForm({
  reportId,
}: {
  reportId: string;
}) {
  const router = useRouter();
  const supabase = createClient();

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");

    if (message.trim().length < 1) {
      setError("Enter a message first.");
      return;
    }

    setSending(true);

    const { error: rpcError } = await supabase.rpc(
      "admin_add_problem_report_message",
      {
        p_report_id: reportId,
        p_message: message.trim(),
      },
    );

    if (rpcError) {
      setError(rpcError.message);
      setSending(false);
      return;
    }

    setMessage("");
    setSending(false);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <textarea
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        maxLength={5000}
        rows={4}
        disabled={sending}
        placeholder="Reply to the student or add internal notes..."
        className="w-full resize-y rounded-xl border border-slate-300 px-4 py-3 text-sm leading-6 text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
      />

      <div className="mt-3 flex justify-end">
        <button
          type="submit"
          disabled={sending || message.trim().length === 0}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {sending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Sending...
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              Send Reply
            </>
          )}
        </button>
      </div>
    </form>
  );
}