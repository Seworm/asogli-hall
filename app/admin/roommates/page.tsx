import { createClient } from "@/lib/supabase/server";
import {
  ArrowLeftRight,
  BedDouble,
  CheckCircle2,
  TriangleAlert,
  Users,
} from "lucide-react";

type RoommatePair = {
  student_a_id: string;
  student_a_number: string;
  student_a_name: string;
  student_a_block: string | null;
  student_a_room: string | null;
  student_a_bed: number | null;
  student_b_id: string;
  student_b_number: string;
  student_b_name: string;
  student_b_block: string | null;
  student_b_room: string | null;
  student_b_bed: number | null;
  is_mutual: boolean;
  is_room_together: boolean;
  created_at: string;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GH", {
    dateStyle: "medium",
  }).format(new Date(value));
}

function BedTag({
  block,
  room,
  bed,
}: {
  block: string | null;
  room: string | null;
  bed: number | null;
}) {
  if (!block || !room || bed === null) {
    return (
      <span className="text-xs font-semibold text-amber-600">
        Not allocated
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700">
      <BedDouble className="h-3.5 w-3.5 text-slate-400" />
      {block}-{room} &middot; Bed {bed}
    </span>
  );
}

export default async function AdminRoommatesPage() {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("admin_roommate_pairs");

  if (error) {
    throw new Error(error.message);
  }

  const pairs = (data ?? []) as RoommatePair[];

  const mutualPairs = pairs.filter((pair) => pair.is_mutual);
  const pendingPairs = pairs.filter((pair) => !pair.is_mutual);
  const togetherCount = mutualPairs.filter(
    (pair) => pair.is_room_together,
  ).length;

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[2rem] bg-[#173f35] px-6 py-8 text-white shadow-[0_20px_60px_rgba(23,63,53,0.18)] sm:px-8 lg:px-10">
        <div className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full border border-white/10" />

        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white/75">
            <Users className="h-3.5 w-3.5" />
            Roommate matching
          </div>

          <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">
            Roommate pairings
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-white/65">
            Declared roommate preferences across the hall and whether matched
            students actually share a room.
          </p>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard title="Total preferences" value={pairs.length} />
        <SummaryCard title="Mutual matches" value={mutualPairs.length} />
        <SummaryCard title="Pending" value={pendingPairs.length} />
        <SummaryCard
          title="Roomed together"
          value={togetherCount}
          warning={mutualPairs.length > 0 && togetherCount < mutualPairs.length}
        />
      </section>

      <section>
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            All preferences
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            A pair is matched when both students have declared each other.
          </p>
        </div>

        {pairs.length === 0 ? (
          <div className="mt-5 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100">
              <Users className="h-7 w-7 text-slate-500" />
            </div>

            <h3 className="mt-5 text-lg font-bold text-slate-900">
              No roommate preferences yet
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              Student preferences will appear here as soon as students start
              requesting roommates.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {pairs.map((pair) => (
              <div
                key={`${pair.student_a_id}-${pair.student_b_id}`}
                className={[
                  "rounded-2xl border bg-white p-5 shadow-sm",
                  pair.is_mutual
                    ? "border-emerald-200"
                    : "border-slate-200",
                ].join(" ")}
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <span className="font-mono text-xs font-bold text-slate-500">
                        {pair.student_a_number}
                      </span>

                      <p className="mt-1 truncate text-sm font-bold text-slate-900">
                        {pair.student_a_name}
                      </p>

                      <div className="mt-1.5">
                        <BedTag
                          block={pair.student_a_block}
                          room={pair.student_a_room}
                          bed={pair.student_a_bed}
                        />
                      </div>
                    </div>

                    <ArrowLeftRight className="h-4 w-4 shrink-0 text-slate-300" />

                    <div className="min-w-0 flex-1">
                      <span className="font-mono text-xs font-bold text-slate-500">
                        {pair.student_b_number}
                      </span>

                      <p className="mt-1 truncate text-sm font-bold text-slate-900">
                        {pair.student_b_name}
                      </p>

                      <div className="mt-1.5">
                        <BedTag
                          block={pair.student_b_block}
                          room={pair.student_b_room}
                          bed={pair.student_b_bed}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {pair.is_mutual ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Matched
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600 ring-1 ring-slate-200">
                        One-sided
                      </span>
                    )}

                    {pair.is_mutual &&
                      (pair.is_room_together ? (
                        <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
                          Same room
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700 ring-1 ring-amber-200">
                          <TriangleAlert className="h-3.5 w-3.5" />
                          Separated
                        </span>
                      ))}

                    <span className="text-[11px] text-slate-400">
                      {formatDate(pair.created_at)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function SummaryCard({
  title,
  value,
  warning = false,
}: {
  title: string;
  value: number;
  warning?: boolean;
}) {
  return (
    <div
      className={[
        "rounded-2xl border p-5 shadow-[0_8px_25px_rgba(16,24,40,0.035)]",
        warning
          ? "border-amber-200 bg-amber-50"
          : "border-slate-200/80 bg-white",
      ].join(" ")}
    >
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
        {title}
      </div>

      <div
        className={[
          "mt-1 text-3xl font-bold tracking-tight",
          warning ? "text-amber-700" : "text-slate-900",
        ].join(" ")}
      >
        {value}
      </div>
    </div>
  );
}