"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  AlertCircle,
  Check,
  Loader2,
  Search,
  UserPlus,
  X,
} from "lucide-react";

type Candidate = {
  student_id: string;
  student_number: string;
  student_name: string;
  level: string;
  programme: string;
  gender: string | null;
  is_allocated: boolean;
  is_already_preferred: boolean;
  prefers_me: boolean;
};

export default function RoommateSearch({
  onAdded,
}: {
  onAdded: () => void;
}) {
  const router = useRouter();
  const supabase = createClient();

  const [query, setQuery] = useState("");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);

  async function search() {
    if (query.trim().length < 2) {
      setError("Enter at least 2 characters to search.");
      return;
    }

    setError("");
    setSearching(true);

    const { data, error: rpcError } = await supabase.rpc(
      "search_roommate_candidates",
      { p_query: query.trim() },
    );

    if (rpcError) {
      setError(rpcError.message);
      setSearching(false);
      return;
    }

    setCandidates((data ?? []) as Candidate[]);
    setSearching(false);
  }

  const addPreference = useCallback(
    async (candidate: Candidate) => {
      setPendingId(candidate.student_id);
      setError("");

      const { data, error: rpcError } = await supabase.rpc(
        "set_roommate_preference",
        {
          p_preferred_student_id: candidate.student_id,
          p_note: null,
        },
      );

      if (rpcError) {
        setError(rpcError.message);
        setPendingId(null);
        return;
      }

      const result = data as { mutual?: boolean } | null;
      setPendingId(null);

      if (result?.mutual) {
        setError("");
      }

      onAdded();
      router.refresh();
    },
    [onAdded, router, supabase],
  );

  useEffect(() => {
    setCandidates([]);
  }, [query]);

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
      <h2 className="text-lg font-bold text-slate-900">
        Find a roommate
      </h2>

      <p className="mt-1 text-sm leading-6 text-slate-500">
        Search by name, student ID or programme. When you both list each
        other the pairing is confirmed automatically.
      </p>

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          search();
        }}
        className="mt-5 flex flex-col gap-3 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="e.g. Ama Serwaa or BTH/2021/001"
            maxLength={80}
            className="w-full rounded-xl border border-slate-300 py-3 pl-9 pr-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-[#173f35] focus:ring-2 focus:ring-[#173f35]/10"
          />
        </div>

        <button
          type="submit"
          disabled={searching}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#173f35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#12352d] disabled:opacity-60"
        >
          {searching ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Search className="h-4 w-4" />
          )}
          Search
        </button>
      </form>

      {candidates.length > 0 && (
        <div className="mt-6 space-y-3">
          {candidates.map((candidate) => {
            const alreadyListed = candidate.is_already_preferred;

            return (
              <div
                key={candidate.student_id}
                className="flex flex-col gap-3 rounded-2xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-500">
                      {candidate.student_number}
                    </span>

                    {candidate.prefers_me && (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                        Listed you
                      </span>
                    )}

                    {candidate.is_allocated && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                        Allocated
                      </span>
                    )}
                  </div>

                  <p className="mt-1.5 text-sm font-bold text-slate-900">
                    {candidate.student_name}
                  </p>

                  <p className="mt-0.5 text-xs text-slate-500">
                    Level {candidate.level} &middot; {candidate.programme}
                  </p>
                </div>

                {alreadyListed ? (
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-500">
                    <Check className="h-3.5 w-3.5" />
                    Requested
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => addPreference(candidate)}
                    disabled={pendingId === candidate.student_id}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#173f35]/20 bg-[#173f35]/5 px-4 py-2.5 text-xs font-bold text-[#173f35] transition hover:bg-[#173f35] hover:text-white disabled:opacity-50"
                  >
                    {pendingId === candidate.student_id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <UserPlus className="h-3.5 w-3.5" />
                    )}
                    Request
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {query.trim().length >= 2 &&
        !searching &&
        candidates.length === 0 &&
        !error && (
          <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
            No students matched. Try a different name or student ID.
          </p>
        )}
    </div>
  );
}