"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeftRight,
  CheckCircle2,
  Inbox,
  Loader2,
  Trash2,
  Users,
} from "lucide-react";

export type Preference = {
  preference_id: string;
  direction: "outgoing" | "incoming";
  student_id: string;
  student_number: string;
  student_name: string;
  level: string;
  programme: string;
  gender: string | null;
  note: string | null;
  status: string;
  is_mutual: boolean;
  roommate_allocation_id: string | null;
  roommate_block_code: string | null;
  roommate_room_number: string | null;
  roommate_bed_number: number | null;
  created_at: string;
};

export function RoommatePreferenceList({
  preferences,
}: {
  preferences: Preference[];
}) {
  const router = useRouter();
  const supabase = createClient();

  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function removePreference(studentId: string) {
    setRemoving(studentId);
    setError("");

    const { error: rpcError } = await supabase.rpc(
      "clear_roommate_preference",
      { p_preferred_student_id: studentId },
    );

    if (rpcError) {
      setError(rpcError.message);
      setRemoving(null);
      return;
    }

    setRemoving(null);
    router.refresh();
  }

  if (preferences.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100">
          <Inbox className="h-7 w-7 text-slate-500" />
        </div>

        <h3 className="mt-5 text-lg font-bold text-slate-900">
          No roommate preferences yet
        </h3>

        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
          Search for a student above to request them as a roommate. You will
          be matched once they list you too.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {preferences.map((preference) => {
        const incoming = preference.direction === "incoming";
        const matched = preference.is_mutual;

        return (
          <div
            key={preference.preference_id}
            className={[
              "rounded-2xl border bg-white p-5 shadow-sm",
              matched
                ? "border-emerald-200"
                : incoming
                ? "border-amber-200"
                : "border-slate-200",
            ].join(" ")}
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-slate-500">
                    {preference.student_number}
                  </span>

                  {matched ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                      <CheckCircle2 className="h-3 w-3" />
                      Matched
                    </span>
                  ) : incoming ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 ring-1 ring-amber-200">
                      <ArrowLeftRight className="h-3 w-3" />
                      Listed you
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 ring-1 ring-slate-200">
                      Awaiting reply
                    </span>
                  )}
                </div>

                <p className="mt-2 text-base font-bold text-slate-900">
                  {preference.student_name}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  Level {preference.level} &middot; {preference.programme}
                </p>

                {preference.roommate_allocation_id && (
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                    <Users className="h-3.5 w-3.5 text-slate-500" />
                    {preference.roommate_block_code} &middot; Room{" "}
                    {preference.roommate_room_number} &middot; Bed{" "}
                    {preference.roommate_bed_number}
                  </p>
                )}
              </div>

              {!incoming && (
                <button
                  type="button"
                  onClick={() => removePreference(preference.student_id)}
                  disabled={removing === preference.student_id}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                >
                  {removing === preference.student_id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  Remove
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}