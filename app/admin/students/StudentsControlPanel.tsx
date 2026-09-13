"use client";

import Link from "next/link";
import {
  ArrowRight,
  BedDouble,
  CheckCircle2,
  CircleAlert,
  CircleX,
  Filter,
  Search,
  SlidersHorizontal,
  UserRound,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";

type Student = {
  id: string;
  student_id: string;
  student_name: string;
  level: number;
  programme: string;
  gender: "male" | "female" | null;
  eligible: boolean;
  activated: boolean;
  allocated: boolean;
};

type StudentsControlPanelProps = {
  students: Student[];
  programmes: string[];
  levels: number[];
};

type ActivationFilter =
  | "all"
  | "activated"
  | "pending";

type GenderFilter =
  | "all"
  | "male"
  | "female"
  | "missing";

type EligibilityFilter =
  | "all"
  | "eligible"
  | "ineligible";

type AllocationFilter =
  | "all"
  | "allocated"
  | "unallocated";

export default function StudentsControlPanel({
  students,
  programmes,
  levels,
}: StudentsControlPanelProps) {
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState("all");
  const [programme, setProgramme] = useState("all");

  const [activation, setActivation] =
    useState<ActivationFilter>("all");

  const [gender, setGender] =
    useState<GenderFilter>("all");

  const [eligibility, setEligibility] =
    useState<EligibilityFilter>("all");

  const [allocation, setAllocation] =
    useState<AllocationFilter>("all");

  const [filtersOpen, setFiltersOpen] =
    useState(false);

  const filteredStudents = useMemo(() => {
    const normalizedSearch =
      search.trim().toLowerCase();

    return students.filter((student) => {
      const matchesSearch =
        normalizedSearch.length === 0 ||
        student.student_name
          .toLowerCase()
          .includes(normalizedSearch) ||
        student.student_id
          .toLowerCase()
          .includes(normalizedSearch) ||
        student.programme
          .toLowerCase()
          .includes(normalizedSearch);

      const matchesLevel =
        level === "all" ||
        String(student.level) === level;

      const matchesProgramme =
        programme === "all" ||
        student.programme === programme;

      const matchesActivation =
        activation === "all" ||
        (activation === "activated" &&
          student.activated) ||
        (activation === "pending" &&
          !student.activated);

      const matchesGender =
        gender === "all" ||
        (gender === "male" &&
          student.gender === "male") ||
        (gender === "female" &&
          student.gender === "female") ||
        (gender === "missing" &&
          student.gender === null);

      const matchesEligibility =
        eligibility === "all" ||
        (eligibility === "eligible" &&
          student.eligible) ||
        (eligibility === "ineligible" &&
          !student.eligible);

      const matchesAllocation =
        allocation === "all" ||
        (allocation === "allocated" &&
          student.allocated) ||
        (allocation === "unallocated" &&
          !student.allocated);

      return (
        matchesSearch &&
        matchesLevel &&
        matchesProgramme &&
        matchesActivation &&
        matchesGender &&
        matchesEligibility &&
        matchesAllocation
      );
    });
  }, [
    students,
    search,
    level,
    programme,
    activation,
    gender,
    eligibility,
    allocation,
  ]);

  const activeFilterCount = [
    level !== "all",
    programme !== "all",
    activation !== "all",
    gender !== "all",
    eligibility !== "all",
    allocation !== "all",
  ].filter(Boolean).length;

  const clearFilters = () => {
    setSearch("");
    setLevel("all");
    setProgramme("all");
    setActivation("all");
    setGender("all");
    setEligibility("all");
    setAllocation("all");
  };

  const allocatedCount = students.filter(
    (student) => student.allocated
  ).length;

  const unallocatedCount =
    students.length - allocatedCount;

  return (
    <section className="overflow-hidden rounded-[24px] border border-slate-200/80 bg-white shadow-[0_10px_35px_rgba(16,24,40,0.045)]">

      {/* =====================================================
          DIRECTORY HEADER
      ====================================================== */}

      <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">

          <div>
            <div className="flex items-center gap-2">
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#173f35]/[0.08] text-[#173f35]">
                <UserRound className="h-4 w-4" />
              </div>

              <div>
                <h2 className="text-base font-bold tracking-tight text-slate-900">
                  Student directory
                </h2>

                <p className="text-[10px] text-slate-400">
                  Search, filter and manage student records
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">

            <div className="rounded-full bg-slate-100 px-3 py-1.5 text-[10px] font-bold text-slate-500">
              Showing{" "}
              <span className="text-slate-900">
                {filteredStudents.length}
              </span>{" "}
              of {students.length}
            </div>

            <div className="hidden rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-bold text-emerald-700 sm:block">
              {allocatedCount} allocated
            </div>

            <div className="hidden rounded-full bg-amber-50 px-3 py-1.5 text-[10px] font-bold text-amber-700 sm:block">
              {unallocatedCount} awaiting bed
            </div>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-[10px] font-bold text-amber-700 transition hover:bg-amber-100"
              >
                <X className="h-3 w-3" />
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* =====================================================
            SEARCH
        ====================================================== */}

        <div className="mt-5 flex flex-col gap-3 lg:flex-row">

          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-300" />

            <input
              type="search"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search by student name, ID or programme..."
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-xs font-medium text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#173f35]/30 focus:bg-white focus:ring-4 focus:ring-[#173f35]/[0.05]"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              setFiltersOpen((value) => !value)
            }
            className={[
              "inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-4 text-xs font-bold transition",
              filtersOpen ||
              activeFilterCount > 0
                ? "border-[#173f35]/20 bg-[#173f35] text-white"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
            ].join(" ")}
          >
            <SlidersHorizontal className="h-4 w-4" />

            Filters

            {activeFilterCount > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#c8a951] px-1.5 text-[9px] text-white">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* =====================================================
            FILTERS
        ====================================================== */}

        {filtersOpen && (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">

            <div className="mb-4 flex items-center gap-2">
              <Filter className="h-3.5 w-3.5 text-[#173f35]" />

              <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400">
                Directory filters
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">

              <FilterSelect
                label="Level"
                value={level}
                onChange={setLevel}
                options={[
                  {
                    value: "all",
                    label: "All levels",
                  },
                  ...levels.map((item) => ({
                    value: String(item),
                    label: `Level ${item}`,
                  })),
                ]}
              />

              <FilterSelect
                label="Programme"
                value={programme}
                onChange={setProgramme}
                options={[
                  {
                    value: "all",
                    label: "All programmes",
                  },
                  ...programmes.map((item) => ({
                    value: item,
                    label: item,
                  })),
                ]}
              />

              <FilterSelect
                label="Activation"
                value={activation}
                onChange={(value) =>
                  setActivation(
                    value as ActivationFilter
                  )
                }
                options={[
                  {
                    value: "all",
                    label: "All statuses",
                  },
                  {
                    value: "activated",
                    label: "Activated",
                  },
                  {
                    value: "pending",
                    label: "Not activated",
                  },
                ]}
              />

              <FilterSelect
                label="Gender"
                value={gender}
                onChange={(value) =>
                  setGender(value as GenderFilter)
                }
                options={[
                  {
                    value: "all",
                    label: "All genders",
                  },
                  {
                    value: "male",
                    label: "Male",
                  },
                  {
                    value: "female",
                    label: "Female",
                  },
                  {
                    value: "missing",
                    label: "Not recorded",
                  },
                ]}
              />

              <FilterSelect
                label="Eligibility"
                value={eligibility}
                onChange={(value) =>
                  setEligibility(
                    value as EligibilityFilter
                  )
                }
                options={[
                  {
                    value: "all",
                    label: "All students",
                  },
                  {
                    value: "eligible",
                    label: "Eligible",
                  },
                  {
                    value: "ineligible",
                    label: "Not eligible",
                  },
                ]}
              />

              <FilterSelect
                label="Accommodation"
                value={allocation}
                onChange={(value) =>
                  setAllocation(
                    value as AllocationFilter
                  )
                }
                options={[
                  {
                    value: "all",
                    label: "All students",
                  },
                  {
                    value: "allocated",
                    label: "Allocated",
                  },
                  {
                    value: "unallocated",
                    label: "Awaiting bed",
                  },
                ]}
              />
            </div>
          </div>
        )}
      </div>

      {/* =====================================================
          DESKTOP TABLE
      ====================================================== */}

      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[1180px] text-left">

          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/80">

              <th className="px-6 py-3 text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">
                Student
              </th>

              <th className="px-4 py-3 text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">
                Academic
              </th>

              <th className="px-4 py-3 text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">
                Gender
              </th>

              <th className="px-4 py-3 text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">
                Eligibility
              </th>

              <th className="px-4 py-3 text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">
                Activation
              </th>

              <th className="px-4 py-3 text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">
                Accommodation
              </th>

              <th className="px-6 py-3 text-right text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">
                Record
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">

            {filteredStudents.map((student) => (
              <DesktopStudentRow
                key={student.id}
                student={student}
              />
            ))}

          </tbody>
        </table>
      </div>

      {/* =====================================================
          MOBILE CARDS
      ====================================================== */}

      <div className="divide-y divide-slate-100 lg:hidden">

        {filteredStudents.map((student) => (
          <MobileStudentCard
            key={student.id}
            student={student}
          />
        ))}

      </div>

      {/* =====================================================
          EMPTY STATE
      ====================================================== */}

      {filteredStudents.length === 0 && (
        <div className="px-6 py-20 text-center">

          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">
            <Search className="h-6 w-6" />
          </div>

          <h3 className="mt-4 text-sm font-bold text-slate-900">
            No students match your filters
          </h3>

          <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-slate-400">
            Try changing the search term or removing
            one or more filters.
          </p>

          <button
            type="button"
            onClick={clearFilters}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#173f35] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#102e27]"
          >
            <X className="h-3.5 w-3.5" />
            Reset directory
          </button>
        </div>
      )}
    </section>
  );
}

/* ============================================================
   DESKTOP ROW
============================================================ */

function DesktopStudentRow({
  student,
}: {
  student: Student;
}) {
  return (
    <tr className="group transition-colors hover:bg-slate-50/70">

      {/* Student */}

      <td className="px-6 py-4">
        <div className="flex items-center gap-3">

          <StudentAvatar
            name={student.student_name}
          />

          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-slate-900">
              {student.student_name}
            </div>

            <div className="mt-0.5 text-[10px] font-medium text-slate-400">
              {student.student_id}
            </div>
          </div>
        </div>
      </td>

      {/* Academic */}

      <td className="px-4 py-4">
        <div className="text-xs font-bold text-slate-800">
          Level {student.level}
        </div>

        <div className="mt-0.5 max-w-[190px] truncate text-[10px] text-slate-400">
          {student.programme}
        </div>
      </td>

      {/* Gender */}

      <td className="px-4 py-4">
        <GenderBadge gender={student.gender} />
      </td>

      {/* Eligibility */}

      <td className="px-4 py-4">
        <EligibilityBadge
          eligible={student.eligible}
        />
      </td>

      {/* Activation */}

      <td className="px-4 py-4">
        <ActivationBadge
          activated={student.activated}
        />
      </td>

      {/* Accommodation */}

      <td className="px-4 py-4">
        <AllocationBadge
          allocated={student.allocated}
        />
      </td>

      {/* Record */}

      <td className="px-6 py-4 text-right">

        <Link
          href={`/admin/students/${student.id}`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[10px] font-bold text-slate-600 shadow-sm transition hover:border-[#173f35]/20 hover:bg-[#173f35] hover:text-white"
        >
          View

          <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
        </Link>

      </td>
    </tr>
  );
}

/* ============================================================
   MOBILE CARD
============================================================ */

function MobileStudentCard({
  student,
}: {
  student: Student;
}) {
  return (
    <div className="p-5">

      <div className="flex items-start gap-3">

        <StudentAvatar
          name={student.student_name}
        />

        <div className="min-w-0 flex-1">

          <div className="flex items-start justify-between gap-3">

            <div className="min-w-0">

              <h3 className="truncate text-xs font-bold text-slate-900">
                {student.student_name}
              </h3>

              <p className="mt-1 text-[10px] font-medium text-slate-400">
                {student.student_id}
              </p>
            </div>

            <Link
              href={`/admin/students/${student.id}`}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-400 transition hover:bg-[#173f35] hover:text-white"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>

          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">

            <MiniDetail
              label="Level"
              value={`Level ${student.level}`}
            />

            <MiniDetail
              label="Gender"
              value={
                student.gender
                  ? capitalize(student.gender)
                  : "Not recorded"
              }
            />

            <MiniDetail
              label="Eligibility"
              value={
                student.eligible
                  ? "Eligible"
                  : "Not eligible"
              }
            />

            <MiniDetail
              label="Activation"
              value={
                student.activated
                  ? "Activated"
                  : "Pending"
              }
            />

            <MiniDetail
              label="Accommodation"
              value={
                student.allocated
                  ? "Allocated"
                  : "Awaiting bed"
              }
            />

            <MiniDetail
              label="Programme"
              value={student.programme}
            />

          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   AVATAR
============================================================ */

function StudentAvatar({
  name,
}: {
  name: string;
}) {
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase() || "ST";

  return (
    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#173f35]/[0.08] text-[10px] font-bold text-[#173f35] ring-1 ring-[#173f35]/[0.06]">
      {initials}
    </div>
  );
}

/* ============================================================
   GENDER BADGE
============================================================ */

function GenderBadge({
  gender,
}: {
  gender: Student["gender"];
}) {
  if (!gender) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1.5 text-[9px] font-bold text-amber-700">
        <CircleAlert className="h-3 w-3" />
        Not recorded
      </span>
    );
  }

  return (
    <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1.5 text-[9px] font-bold capitalize text-slate-600">
      {gender}
    </span>
  );
}

/* ============================================================
   ELIGIBILITY BADGE
============================================================ */

function EligibilityBadge({
  eligible,
}: {
  eligible: boolean;
}) {
  return eligible ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1.5 text-[9px] font-bold text-emerald-700">
      <CheckCircle2 className="h-3 w-3" />
      Eligible
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1.5 text-[9px] font-bold text-rose-700">
      <CircleX className="h-3 w-3" />
      Not eligible
    </span>
  );
}

/* ============================================================
   ACTIVATION BADGE
============================================================ */

function ActivationBadge({
  activated,
}: {
  activated: boolean;
}) {
  return activated ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1.5 text-[9px] font-bold text-emerald-700">
      <CheckCircle2 className="h-3 w-3" />
      Activated
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1.5 text-[9px] font-bold text-amber-700">
      <CircleAlert className="h-3 w-3" />
      Pending
    </span>
  );
}

/* ============================================================
   ALLOCATION BADGE
============================================================ */

function AllocationBadge({
  allocated,
}: {
  allocated: boolean;
}) {
  return allocated ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1.5 text-[9px] font-bold text-emerald-700">
      <BedDouble className="h-3 w-3" />
      Allocated
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1.5 text-[9px] font-bold text-amber-700">
      <CircleAlert className="h-3 w-3" />
      Awaiting bed
    </span>
  );
}

/* ============================================================
   MINI DETAIL
============================================================ */

function MiniDetail({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2">

      <p className="text-[8px] font-bold uppercase tracking-[0.12em] text-slate-400">
        {label}
      </p>

      <p className="mt-1 truncate text-[10px] font-bold text-slate-700">
        {value}
      </p>

    </div>
  );
}

/* ============================================================
   FILTER SELECT
============================================================ */

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: {
    value: string;
    label: string;
  }[];
}) {
  return (
    <label className="block">

      <span className="mb-1.5 block text-[8px] font-bold uppercase tracking-[0.12em] text-slate-400">
        {label}
      </span>

      <select
        value={value}
        onChange={(event) =>
          onChange(event.target.value)
        }
        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[10px] font-semibold text-slate-700 outline-none transition focus:border-[#173f35]/30 focus:ring-4 focus:ring-[#173f35]/[0.05]"
      >
        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
          >
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/* ============================================================
   CAPITALIZE
============================================================ */

function capitalize(value: string) {
  return (
    value.charAt(0).toUpperCase() +
    value.slice(1)
  );
}