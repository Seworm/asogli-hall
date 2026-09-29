import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BedDouble, LogOut, UserRound, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import RoommateSearch from "./RoommateSearch";
import {
  RoommatePreferenceList,
  type Preference,
} from "./RoommatePreferenceList";

type SuggestedBed = {
  bed_id: string;
  bed_number: number;
  room_code: string;
  block_code: string;
  block_name: string;
  floor: string;
  matched_roommate: string;
  reason: string;
};

export default async function StudentRoommatesPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: student } = await supabase
    .from("students")
    .select("id, student_name")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!student) {
    redirect("/login");
  }

  const [{ data: preferences }, { data: suggested }] = await Promise.all([
    supabase.rpc("my_roommate_preferences"),
    supabase.rpc("roommate_suggested_beds"),
  ]);

  const preferenceList = (preferences ?? []) as Preference[];
  const suggestedBeds = (suggested ?? []) as SuggestedBed[];

  const matchedCount = preferenceList.filter(
    (preference) => preference.is_mutual,
  ).length;

  return (
    <main className="min-h-screen bg-[#f7f8fc]">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/student"
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              aria-label="Back to portal"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>

            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                Asogli Hall
              </p>

              <h1 className="text-lg font-bold text-slate-900">
                Roommate Preferences
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-2 sm:flex">
              <UserRound className="h-3.5 w-3.5 text-slate-500" />

              <span className="max-w-[160px] truncate text-xs font-semibold text-slate-600">
                {student.student_name}
              </span>
            </div>

            <form action="/api/auth/logout" method="post">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
        <section className="overflow-hidden rounded-[2rem] bg-[#173f35] p-7 text-white shadow-[0_18px_50px_rgba(16,24,40,0.08)] sm:p-9">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white/75">
            <Users className="h-3.5 w-3.5" />
            Roommate matching
          </div>

          <h2 className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">
            Choose who you share a room with.
          </h2>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-white/65">
            List a student you would like to room with. When you both choose
            each other the pairing is confirmed and we suggest beds in the
            same room.
          </p>

          <div className="mt-7 grid gap-3 sm:grid-cols-3">
            <StatCard label="Preferences" value={preferenceList.length} />
            <StatCard label="Matched" value={matchedCount} />
            <StatCard label="Suggested beds" value={suggestedBeds.length} />
          </div>
        </section>

        <div className="mt-6">
          <RoommateSearch onAdded={() => {}} />
        </div>

        <section className="mt-6">
          <div className="mb-4">
            <h2 className="text-lg font-bold text-slate-900">
              Your preferences
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Requests you sent and students who listed you.
            </p>
          </div>

          <RoommatePreferenceList preferences={preferenceList} />
        </section>

        {suggestedBeds.length > 0 && (
          <section className="mt-6">
            <div className="mb-4">
              <h2 className="text-lg font-bold text-slate-900">
                Suggested beds
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Available beds in rooms where your matched roommate is
                allocated.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {suggestedBeds.map((bed) => (
                <div
                  key={bed.bed_id}
                  className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-slate-500">
                      {bed.block_code}-{bed.room_code}
                    </span>

                    <BedDouble className="h-4 w-4 text-[#173f35]" />
                  </div>

                  <p className="mt-3 text-2xl font-black text-slate-900">
                    Bed {bed.bed_number}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {bed.block_name} &middot; Floor {bed.floor}
                  </p>

                  <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                    With {bed.matched_roommate}
                  </p>
                </div>
              ))}
            </div>

            <Link
              href="/student/allocation"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#173f35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#12352d]"
            >
              Go to allocation
              <BedDouble className="h-4 w-4" />
            </Link>
          </section>
        )}
      </div>
    </main>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4">
      <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-white/45">
        {label}
      </p>

      <p className="mt-1 text-2xl font-bold text-white">{value}</p>
    </div>
  );
}