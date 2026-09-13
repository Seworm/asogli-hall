import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  CheckCircle2,
  CircleUserRound,
  Home,
  Printer,
  Info,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import AllocationSelector from "./AllocationSelector";

type Bed = {
  bed_id: string;
  room_id: string;
  block_code: string;
  block_name: string;
  room_number: string;
  bed_number: number;
  room_gender_rule: "any" | "male_only" | "female_only";
  capacity: number;
};

type Roommate = {
  allocation_id: string;
  student_uuid: string;
  student_number: string;
  student_name: string;
  level: string;
  programme: string;
  bed_number: number;
  room_id: string;
  room_code: string;
};

export default async function StudentAllocationPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: student, error: studentError } = await supabase
    .from("students")
    .select(
      "id, student_id, student_name, level, programme, gender, eligible, is_active"
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (studentError || !student || !student.is_active) {
    redirect("/login");
  }

  /*
   * Allocation is only available to eligible students.
   */
  if (!student.eligible) {
    return (
      <main className="min-h-screen overflow-hidden bg-[#f7f8fc] text-slate-950">
        <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-xl">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
            <Link href="/student" className="group flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#173f35] shadow-lg shadow-[#173f35]/10">
                <Home className="h-5 w-5 text-white" />
              </div>

              <div>
                <p className="text-sm font-bold tracking-tight text-[#173f35]">
                  Asogli Hall
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                  Accommodation
                </p>
              </div>
            </Link>

            <Link
              href="/student"
              className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"
            >
              <ArrowLeft className="h-4 w-4" />
              Dashboard
            </Link>
          </div>
        </header>

        <div className="relative mx-auto max-w-4xl px-5 py-12 sm:px-8 sm:py-20">
          <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-red-100/60 blur-3xl" />
          <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[#c8a951]/10 blur-3xl" />

          <section className="relative overflow-hidden rounded-[2rem] border border-red-100 bg-white p-7 shadow-[0_20px_60px_rgba(16,24,40,0.08)] sm:p-10">
            <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-red-50" />

            <div className="relative">
              <div className="mb-7 grid h-14 w-14 place-items-center rounded-2xl bg-red-50">
                <ShieldCheck className="h-7 w-7 text-red-600" />
              </div>

              <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-600">
                Allocation unavailable
              </p>

              <h1 className="mt-3 max-w-2xl text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                Your accommodation allocation is currently unavailable.
              </h1>

              <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">
                Your student record has been marked as ineligible for room
                allocation. If you believe this is incorrect, please contact
                the appropriate hall or MSA administrator.
              </p>

              <Link
                href="/student"
                className="mt-8 inline-flex items-center gap-2 rounded-xl bg-[#173f35] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-[#173f35]/15 transition hover:-translate-y-0.5 hover:bg-[#102e27]"
              >
                Return to dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </section>
        </div>
      </main>
    );
  }

  /*
   * Gender is mandatory before allocation.
   */
  if (student.gender === null) {
    redirect("/student/profile");
  }

  /*
   * Check whether the student already has an active allocation.
   */
  const { data: allocation, error: allocationError } =
    await supabase.rpc("my_allocation");

  if (allocationError) {
    console.error("Unable to load student allocation:", allocationError);
  }

  const currentAllocation = allocation?.[0] ?? null;

  /*
   * A student with an active allocation must not receive
   * another set of available beds.
   *
   * Instead, load the occupants of the student's current room.
   */
  if (currentAllocation) {
    let roommates: Roommate[] = [];
    let roommatesError: unknown = null;

    const { data: roommateData, error: roommateRpcError } =
      await supabase.rpc("my_roommates");

    if (roommateRpcError) {
      roommatesError = roommateRpcError;

      console.error(
        "Unable to load student roommates:",
        roommateRpcError
      );
    } else {
      roommates = (roommateData ?? []) as Roommate[];
    }

    const myRoommates = roommates.filter(
      (roommate) => roommate.student_uuid !== student.id
    );

    const occupiedBeds = roommates.length;
    const roomCapacity = 4;
    const availableBeds = Math.max(roomCapacity - occupiedBeds, 0);

    return (
      <main className="min-h-screen overflow-hidden bg-[#f7f8fc] text-slate-950">
        <header className="sticky top-0 z-30 border-b border-white/70 bg-white/75 backdrop-blur-xl">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
            <Link href="/student" className="flex items-center gap-3">
              <div className="relative grid h-11 w-11 place-items-center overflow-hidden rounded-2xl bg-[#173f35] shadow-lg shadow-[#173f35]/10">
                <div className="absolute inset-0 bg-gradient-to-br from-[#215b4c] to-[#102e27]" />

                <svg
                  viewBox="0 0 48 48"
                  className="relative h-7 w-7"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M8 21.5 24 9l16 12.5v16a2.5 2.5 0 0 1-2.5 2.5h-27A2.5 2.5 0 0 1 8 37.5v-16Z"
                    stroke="#fff"
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M15 39V24h18v15"
                    stroke="#fff"
                    strokeWidth="2.4"
                  />
                  <path
                    d="M20 39V29h8v10"
                    stroke="#c8a951"
                    strokeWidth="2.4"
                  />
                  <path
                    d="M5 22.5 24 7l19 15.5"
                    stroke="#c8a951"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <div>
                <p className="text-sm font-bold tracking-tight text-[#173f35]">
                  Asogli Hall
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                  Accommodation
                </p>
              </div>
            </Link>

            <Link
              href="/student"
              className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"
            >
              <ArrowLeft className="h-4 w-4" />
              Dashboard
            </Link>
          </div>
        </header>

        <div className="relative mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
          <div className="pointer-events-none absolute -right-40 top-0 h-[32rem] w-[32rem] rounded-full bg-[#c8a951]/10 blur-3xl" />
          <div className="pointer-events-none absolute -left-40 top-[30rem] h-[28rem] w-[28rem] rounded-full bg-[#173f35]/5 blur-3xl" />

          {/* Allocation hero */}
          <section className="relative overflow-hidden rounded-[2rem] bg-[#173f35] px-6 py-8 shadow-[0_24px_70px_rgba(23,63,53,0.18)] sm:px-10 sm:py-10">
            <div className="absolute right-0 top-0 h-72 w-72 translate-x-24 -translate-y-24 rounded-full border border-white/10" />
            <div className="absolute right-20 top-12 h-40 w-40 rounded-full border border-[#c8a951]/20" />

            <div className="relative grid gap-10 lg:grid-cols-[1fr_auto] lg:items-center">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-400/10 px-3 py-1.5 text-xs font-bold text-emerald-100">
                  <CheckCircle2 className="h-4 w-4" />
                  Allocation confirmed
                </div>

                <p className="mt-6 text-sm font-medium text-white/55">
                  Your accommodation
                </p>

                <h1 className="mt-1 text-4xl font-black tracking-tight text-white sm:text-6xl">
                  {currentAllocation.room_code}
                </h1>

                <p className="mt-2 text-lg text-white/70">
                  Bed {currentAllocation.bed_number}
                </p>

                <p className="mt-5 max-w-2xl text-sm leading-6 text-white/60">
                  Your room assignment is active. You can view the current
                  occupants of your room below.
                </p>

                {/* PRINT TICKET ACTION */}
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    href="/student/allocation/ticket"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#173f35] shadow-lg shadow-black/10 transition hover:-translate-y-0.5 hover:bg-[#f8f8f5] focus:outline-none focus:ring-2 focus:ring-white/40"
                  >
                    <Printer className="h-4 w-4" />
                    Print allocation ticket
                  </Link>
                </div>
              </div>

              <div className="hidden h-44 w-44 place-items-center rounded-[2rem] border border-white/10 bg-white/5 lg:grid">
                <div className="grid h-24 w-24 place-items-center rounded-3xl bg-[#c8a951]/15">
                  <BedDouble className="h-12 w-12 text-[#c8a951]" />
                </div>
              </div>
            </div>
          </section>

          {/* Student identity */}
          <section className="relative -mt-5 px-3 sm:px-8">
            <div className="grid gap-3 rounded-2xl border border-slate-200/80 bg-white/95 p-3 shadow-[0_15px_40px_rgba(16,24,40,0.07)] backdrop-blur-xl sm:grid-cols-3">
              <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-4">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#173f35]/10">
                  <CircleUserRound className="h-5 w-5 text-[#173f35]" />
                </div>

                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    Student
                  </p>
                  <p className="truncate text-sm font-bold text-slate-900">
                    {student.student_name}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-4">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#c8a951]/15">
                  <ShieldCheck className="h-5 w-5 text-[#8d711d]" />
                </div>

                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    Student ID
                  </p>
                  <p className="text-sm font-bold text-slate-900">
                    {student.student_id}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-4">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50">
                  <Users className="h-5 w-5 text-emerald-700" />
                </div>

                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    Room occupancy
                  </p>
                  <p className="text-sm font-bold text-slate-900">
                    {occupiedBeds} / {roomCapacity} beds
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Room overview */}
          <section className="relative mt-10">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                    Your bed
                  </p>

                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#173f35]/10">
                    <BedDouble className="h-4 w-4 text-[#173f35]" />
                  </div>
                </div>

                <p className="mt-4 text-3xl font-black text-[#173f35]">
                  {currentAllocation.bed_number}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  Your assigned sleeping space
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                    Occupied
                  </p>

                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-50">
                    <Users className="h-4 w-4 text-emerald-700" />
                  </div>
                </div>

                <p className="mt-4 text-3xl font-black text-slate-900">
                  {occupiedBeds}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  Active occupants
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                    Available
                  </p>

                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#f8f2df]">
                    <CheckCircle2 className="h-4 w-4 text-[#8d711d]" />
                  </div>
                </div>

                <p className="mt-4 text-3xl font-black text-slate-900">
                  {availableBeds}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  Unallocated beds
                </p>
              </div>
            </div>
          </section>

          {/* Roommates */}
          <section className="relative mt-12">
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8d711d]">
                  Your room
                </p>

                <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
                  Roommates
                </h2>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                  Students currently assigned to room{" "}
                  <span className="font-semibold text-slate-700">
                    {currentAllocation.room_code}
                  </span>
                  .
                </p>
              </div>

              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 shadow-sm">
                <Users className="h-4 w-4 text-[#173f35]" />
                {occupiedBeds} / {roomCapacity} occupied
              </div>
            </div>

            {roommatesError ? (
              <div className="rounded-[2rem] border border-amber-100 bg-white p-7 shadow-[0_16px_50px_rgba(16,24,40,0.06)] sm:p-9">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#f8f2df]">
                  <Info className="h-6 w-6 text-[#8d711d]" />
                </div>

                <h3 className="mt-5 text-xl font-bold text-slate-950">
                  Roommates could not be loaded
                </h3>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                  Your allocation is still active, but the current room
                  occupants could not be retrieved. Please refresh the page or
                  try again later.
                </p>

                <Link
                  href="/student"
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#173f35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#102e27]"
                >
                  Return to dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  {roommates.map((roommate) => {
                    const isMe = roommate.student_uuid === student.id;

                    const initials = roommate.student_name
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((name) => name.charAt(0))
                      .join("")
                      .toUpperCase();

                    return (
                      <div
                        key={roommate.allocation_id}
                        className={`relative overflow-hidden rounded-2xl border p-5 shadow-sm transition ${
                          isMe
                            ? "border-[#c8a951]/50 bg-[#fffdf5]"
                            : "border-slate-200/80 bg-white hover:-translate-y-0.5 hover:shadow-md"
                        }`}
                      >
                        {isMe && (
                          <div className="absolute right-0 top-0 rounded-bl-2xl bg-[#c8a951] px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-[#173f35]">
                            You
                          </div>
                        )}

                        <div className="flex items-start gap-4">
                          <div
                            className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-sm font-black ${
                              isMe
                                ? "bg-[#173f35] text-white"
                                : "bg-[#173f35]/10 text-[#173f35]"
                            }`}
                          >
                            {initials}
                          </div>

                          <div className="min-w-0 flex-1 pr-10">
                            <h3 className="truncate text-base font-bold text-slate-950">
                              {roommate.student_name}
                            </h3>

                            <p className="mt-1 text-sm font-medium text-slate-500">
                              {roommate.student_number}
                            </p>

                            <div className="mt-4 flex flex-wrap gap-2">
                              <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-600">
                                Level {roommate.level}
                              </span>

                              <span className="max-w-full truncate rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-600">
                                {roommate.programme}
                              </span>
                            </div>
                          </div>

                          <div className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center">
                            <p className="text-[9px] font-black uppercase tracking-[0.12em] text-slate-400">
                              Bed
                            </p>

                            <p className="mt-0.5 text-lg font-black text-[#173f35]">
                              {roommate.bed_number}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {myRoommates.length === 0 && (
                  <div className="mt-4 rounded-[2rem] border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
                    <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#173f35]/10">
                      <CircleUserRound className="h-7 w-7 text-[#173f35]" />
                    </div>

                    <h3 className="mt-4 text-lg font-bold text-slate-900">
                      You currently have no roommates
                    </h3>

                    <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                      You are currently the only student with an active
                      allocation in this room.
                    </p>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Allocation information */}
          <section className="relative mt-8">
            <div className="flex flex-col gap-4 rounded-2xl border border-[#c8a951]/20 bg-[#f8f2df]/50 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#173f35]" />

                <div>
                  <p className="font-semibold text-[#173f35]">
                    You already have a room assignment.
                  </p>

                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    A second active allocation cannot be created for your
                    student record.
                  </p>
                </div>
              </div>

              <Link
                href="/student"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#173f35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#102e27]"
              >
                View dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </section>

          {/* Privacy notice */}
          <section className="mt-6 rounded-2xl border border-slate-200/80 bg-white p-5">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#173f35]" />

              <div>
                <p className="text-sm font-bold text-slate-900">
                  Room information is protected
                </p>

                <p className="mt-1 text-xs leading-6 text-slate-500">
                  You can see the names, student IDs, programmes, levels and
                  bed numbers of students currently assigned to your room.
                  Personal contact information is not displayed.
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>
    );
  }

  /*
   * Gender is now guaranteed non-null.
   */
  const { data: beds, error: bedsError } = await supabase.rpc(
    "available_beds",
    {
      p_block_code: null,
      p_gender: student.gender,
    }
  );

  const availableBeds = (beds ?? []) as Bed[];

  /*
   * Count available beds by block.
   */
  const blockCounts = availableBeds.reduce<Record<string, number>>(
    (counts, bed) => {
      counts[bed.block_code] = (counts[bed.block_code] ?? 0) + 1;
      return counts;
    },
    {}
  );

  /*
   * Count unique available rooms by block.
   * This is more useful for the Block -> Room -> Bed flow.
   */
  const blockRoomCounts = availableBeds.reduce<
    Record<string, Set<string>>
  >((counts, bed) => {
    if (!counts[bed.block_code]) {
      counts[bed.block_code] = new Set();
    }

    counts[bed.block_code].add(bed.room_id);

    return counts;
  }, {});

  const blockOrder = ["DOME", "AHOE", "HLIHA", "BANKOE"];

  return (
    <main className="min-h-screen overflow-hidden bg-[#f7f8fc] text-slate-950">
      <header className="sticky top-0 z-40 border-b border-white/70 bg-white/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/student" className="group flex items-center gap-3">
            <div className="relative grid h-11 w-11 place-items-center overflow-hidden rounded-2xl bg-[#173f35] shadow-lg shadow-[#173f35]/10 transition group-hover:scale-[1.03]">
              <div className="absolute inset-0 bg-gradient-to-br from-[#215b4c] to-[#102e27]" />

              <svg
                viewBox="0 0 48 48"
                className="relative h-7 w-7"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M8 21.5 24 9l16 12.5v16a2.5 2.5 0 0 1-2.5 2.5h-27A2.5 2.5 0 0 1 8 37.5v-16Z"
                  stroke="#fff"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                <path
                  d="M15 39V24h18v15"
                  stroke="#fff"
                  strokeWidth="2.4"
                />
                <path
                  d="M20 39V29h8v10"
                  stroke="#c8a951"
                  strokeWidth="2.4"
                />
                <path
                  d="M5 22.5 24 7l19 15.5"
                  stroke="#c8a951"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <div>
              <p className="text-sm font-bold tracking-tight text-[#173f35]">
                Asogli Hall
              </p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                Accommodation
              </p>
            </div>
          </Link>

          <Link
            href="/student"
            className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"
          >
            <ArrowLeft className="h-4 w-4" />
            Dashboard
          </Link>
        </div>
      </header>

      <div className="relative mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12">
        <div className="pointer-events-none absolute -right-40 top-0 h-[32rem] w-[32rem] rounded-full bg-[#c8a951]/10 blur-3xl" />
        <div className="pointer-events-none absolute -left-40 top-[30rem] h-[28rem] w-[28rem] rounded-full bg-[#173f35]/5 blur-3xl" />

        {/* Hero */}
        <section className="relative overflow-hidden rounded-[2rem] bg-[#173f35] px-6 py-8 shadow-[0_24px_70px_rgba(23,63,53,0.18)] sm:px-10 sm:py-10">
          <div className="absolute right-0 top-0 h-72 w-72 translate-x-24 -translate-y-24 rounded-full border border-white/10" />
          <div className="absolute right-20 top-12 h-40 w-40 rounded-full border border-[#c8a951]/20" />
          <div className="absolute bottom-0 left-1/2 h-32 w-32 -translate-x-1/2 translate-y-20 rounded-full bg-[#c8a951]/10 blur-2xl" />

          <div className="relative grid gap-10 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/80">
                <Sparkles className="h-3.5 w-3.5 text-[#c8a951]" />
                Accommodation portal
              </div>

              <p className="mt-6 text-sm font-medium text-white/55">
                Welcome, {student.student_name.split(" ")[0]}
              </p>

              <h1 className="mt-1 max-w-2xl text-3xl font-black tracking-tight text-white sm:text-5xl">
                Choose your space.
                <span className="block text-[#d9bd6c]">
                  Make it your own.
                </span>
              </h1>

              <p className="mt-4 max-w-2xl text-sm leading-7 text-white/65 sm:text-base">
                Select a compatible available bed across Asogli Hall. Your
                gender eligibility and room restrictions are automatically
                enforced by the accommodation system.
              </p>

              <div className="mt-7 flex flex-wrap gap-2">
                <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-2 text-xs font-semibold text-white/75">
                  <CheckCircle2 className="h-4 w-4 text-[#d9bd6c]" />
                  {availableBeds.length} compatible beds
                </div>

                <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-2 text-xs font-semibold capitalize text-white/75">
                  <CircleUserRound className="h-4 w-4 text-[#d9bd6c]" />
                  {student.gender} accommodation
                </div>
              </div>
            </div>

            <div className="hidden h-48 w-48 place-items-center lg:grid">
              <svg
                viewBox="0 0 220 220"
                className="h-full w-full"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="110"
                  cy="110"
                  r="82"
                  stroke="rgba(255,255,255,0.10)"
                  strokeWidth="1"
                />
                <circle
                  cx="110"
                  cy="110"
                  r="60"
                  stroke="rgba(200,169,81,0.35)"
                  strokeWidth="1.5"
                />
                <path
                  d="M55 101 110 58l55 43v55H55v-55Z"
                  stroke="#fff"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <path
                  d="M78 156v-45h64v45"
                  stroke="#fff"
                  strokeWidth="3"
                />
                <path
                  d="M96 156v-29h28v29"
                  stroke="#c8a951"
                  strokeWidth="3"
                />
                <path
                  d="M46 103 110 53l64 50"
                  stroke="#c8a951"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="110" cy="53" r="5" fill="#c8a951" />
              </svg>
            </div>
          </div>
        </section>

        {/* Student identity strip */}
        <section className="relative -mt-5 px-3 sm:px-8">
          <div className="grid gap-3 rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-[0_15px_40px_rgba(16,24,40,0.07)] backdrop-blur-xl sm:grid-cols-3">
            <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-4">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#173f35]/10">
                <CircleUserRound className="h-5 w-5 text-[#173f35]" />
              </div>

              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                  Student
                </p>
                <p className="truncate text-sm font-bold text-slate-900">
                  {student.student_name}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-4">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#c8a951]/15">
                <ShieldCheck className="h-5 w-5 text-[#8d711d]" />
              </div>

              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                  Student ID
                </p>
                <p className="text-sm font-bold text-slate-900">
                  {student.student_id}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-4">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50">
                <BedDouble className="h-5 w-5 text-emerald-700" />
              </div>

              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                  Compatible inventory
                </p>
                <p className="text-sm font-bold text-slate-900">
                  {availableBeds.length} beds
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Allocation area */}
        <section className="relative mt-12">
          <div className="mb-6 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8d711d]">
                Find your accommodation
              </p>

              <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
                Choose your block
              </h2>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                Start by choosing a block. You will then select a room within
                that block and finally choose an available bed.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {blockOrder.map((block) => (
                <div
                  key={block}
                  className="rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 shadow-sm"
                >
                  {block}

                  <span className="ml-1.5 text-slate-400">
                    {blockRoomCounts[block]?.size ?? 0} rooms
                  </span>
                </div>
              ))}
            </div>
          </div>

          {bedsError ? (
            <div className="overflow-hidden rounded-[2rem] border border-red-100 bg-white shadow-[0_16px_50px_rgba(16,24,40,0.06)]">
              <div className="p-8 sm:p-10">
                <div className="grid h-14 w-14 place-items-center rounded-2xl bg-red-50">
                  <Info className="h-7 w-7 text-red-600" />
                </div>

                <h3 className="mt-6 text-xl font-bold text-slate-950">
                  Unable to load available beds
                </h3>

                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">
                  The accommodation inventory could not be loaded at this
                  time. Please return to your dashboard and try again.
                </p>

                <Link
                  href="/student"
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#173f35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#102e27]"
                >
                  Return to dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          ) : availableBeds.length === 0 ? (
            <div className="overflow-hidden rounded-[2rem] border border-amber-100 bg-white shadow-[0_16px_50px_rgba(16,24,40,0.06)]">
              <div className="relative p-8 sm:p-10">
                <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-amber-50" />

                <div className="relative">
                  <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[#f8f2df]">
                    <BedDouble className="h-7 w-7 text-[#8d711d]" />
                  </div>

                  <h3 className="mt-6 text-xl font-bold text-slate-950">
                    No compatible beds are currently available
                  </h3>

                  <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                    There are currently no available beds compatible with your
                    accommodation category. Please check again later or
                    contact the hall administrator.
                  </p>

                  <Link
                    href="/student"
                    className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#173f35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#102e27]"
                  >
                    Return to dashboard
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <div className="overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white p-4 shadow-[0_18px_60px_rgba(16,24,40,0.07)] sm:p-6">
              <div className="mb-5 flex items-center gap-3 rounded-2xl bg-[#f7f8fc] p-4">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#173f35]">
                  <BedDouble className="h-5 w-5 text-white" />
                </div>

                <div>
                  <p className="text-sm font-bold text-slate-900">
                    Block → Room → Bed
                  </p>
                  <p className="text-xs text-slate-500">
                    Select a block first, then choose your room and available
                    bed.
                  </p>
                </div>
              </div>

              <AllocationSelector
                beds={availableBeds}
                studentId={student.id}
                studentGender={student.gender}
              />
            </div>
          )}
        </section>

        {/* Footer guidance */}
        <section className="mt-8 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />

            <h3 className="mt-4 text-sm font-bold text-slate-900">
              Live availability
            </h3>

            <p className="mt-1 text-xs leading-5 text-slate-500">
              Only beds currently returned as available by the accommodation
              system are presented for selection.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
            <ShieldCheck className="h-5 w-5 text-[#173f35]" />

            <h3 className="mt-4 text-sm font-bold text-slate-900">
              Eligibility protected
            </h3>

            <p className="mt-1 text-xs leading-5 text-slate-500">
              Gender and room restrictions are enforced by the server, not
              merely by the interface.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
            <Info className="h-5 w-5 text-[#8d711d]" />

            <h3 className="mt-4 text-sm font-bold text-slate-900">
              Need assistance?
            </h3>

            <p className="mt-1 text-xs leading-5 text-slate-500">
              If your expected accommodation option is unavailable, contact
              the hall administrator rather than attempting to bypass the
              allocation process.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}