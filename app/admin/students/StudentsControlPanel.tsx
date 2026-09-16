"use client";

import Link from "next/link";
import {
  ArrowRight,
  BedDouble,
  Check,
  CheckCircle2,
  CircleAlert,
  CircleX,
  Clipboard,
  Filter,
  Loader2,
  Plus,
  Search,
  SlidersHorizontal,
  UserRound,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createStudent } from "./actions";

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

type CreatedStudent = {
  student_uuid: string;
  student_id: string;
  student_name: string;
  level: number;
  programme: string;
  gender: "male" | "female" | null;
  phone?: string | null;
  access_code: string;
};

export default function StudentsControlPanel({
  students,
  programmes,
  levels,
}: StudentsControlPanelProps) {
  const router = useRouter();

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

  const [addStudentOpen, setAddStudentOpen] =
    useState(false);

  const [creating, setCreating] =
    useState(false);

  const [createError, setCreateError] =
    useState("");

  const [createdStudent, setCreatedStudent] =
    useState<CreatedStudent | null>(null);

  const [copied, setCopied] =
    useState(false);

  const [form, setForm] = useState({
    studentId: "",
    studentName: "",
    level: "",
    programme: "",
    gender: "",
    phone: "",
  });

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

  const resetAddStudent = () => {
    setForm({
      studentId: "",
      studentName: "",
      level: "",
      programme: "",
      gender: "",
      phone: "",
    });

    setCreateError("");
    setCreatedStudent(null);
    setCopied(false);
  };

  const closeAddStudent = () => {
    if (creating) return;

    setAddStudentOpen(false);
    resetAddStudent();
  };

  const handleCreateStudent = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setCreateError("");

    if (!form.studentId.trim()) {
      setCreateError("Student ID is required.");
      return;
    }

    if (!form.studentName.trim()) {
      setCreateError("Student name is required.");
      return;
    }

    if (!form.level) {
      setCreateError("Please select a level.");
      return;
    }

    if (!form.programme.trim()) {
      setCreateError("Programme is required.");
      return;
    }

    if (!form.gender) {
      setCreateError("Please select the student's gender.");
      return;
    }

    setCreating(true);

    const result = await createStudent({
      studentId: form.studentId.trim(),
      studentName: form.studentName.trim(),
      level: Number(form.level),
      programme: form.programme.trim(),
      gender:
        form.gender === "male" ||
        form.gender === "female"
          ? form.gender
          : null,
      phone: form.phone.trim(),
    });

    setCreating(false);

    if (!result.success) {
      setCreateError(
        result.error || "Unable to create student."
      );
      return;
    }

    setCreatedStudent({
      student_uuid: result.student_uuid!,
      student_id: result.student_id!,
      student_name: result.student_name!,
      level: result.level!,
      programme: result.programme!,
      gender: result.gender ?? null,
      phone: result.phone,
      access_code: result.access_code!,
    });

    router.refresh();
  };

  const copyAccessCode = async () => {
    if (!createdStudent?.access_code) return;

    await navigator.clipboard.writeText(
      createdStudent.access_code
    );

    setCopied(true);

    window.setTimeout(() => {
      setCopied(false);
    }, 1800);
  };

  return (
    <>
      <section className="overflow-hidden rounded-[24px] border border-slate-200/80 bg-white shadow-[0_10px_35px_rgba(16,24,40,0.045)]">

        {/* DIRECTORY HEADER */}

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

              <button
                type="button"
                onClick={() => {
                  resetAddStudent();
                  setAddStudentOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#173f35] px-4 py-2.5 text-[10px] font-bold text-white shadow-sm transition hover:bg-[#102e27]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add student
              </button>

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

          {/* SEARCH */}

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

          {/* FILTERS */}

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

        {/* DESKTOP TABLE */}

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

        {/* MOBILE CARDS */}

        <div className="divide-y divide-slate-100 lg:hidden">

          {filteredStudents.map((student) => (
            <MobileStudentCard
              key={student.id}
              student={student}
            />
          ))}

        </div>

        {/* EMPTY STATE */}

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

      {/* ======================================================
          ADD STUDENT MODAL
      ======================================================= */}

      {addStudentOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[2px]">

          <div
            className="absolute inset-0"
            onClick={closeAddStudent}
          />

          <div className="relative z-10 max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-[24px] border border-slate-200 bg-white shadow-2xl">

            {!createdStudent ? (
              <>
                <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5">

                  <div className="flex items-center gap-3">

                    <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#173f35]/[0.08] text-[#173f35]">
                      <Plus className="h-4 w-4" />
                    </div>

                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Add student
                      </h2>

                      <p className="mt-0.5 text-[10px] text-slate-400">
                        Create a student record and generate an access code
                      </p>
                    </div>

                  </div>

                  <button
                    type="button"
                    onClick={closeAddStudent}
                    disabled={creating}
                    className="grid h-8 w-8 place-items-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
                  >
                    <X className="h-4 w-4" />
                  </button>

                </div>

                <form
                  onSubmit={handleCreateStudent}
                  className="space-y-5 p-6"
                >

                  <div className="grid gap-4 sm:grid-cols-2">

                    <FormField
                      label="Student ID"
                      required
                    >
                      <input
                        value={form.studentId}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            studentId:
                              event.target.value,
                          }))
                        }
                        placeholder="e.g. 202312345"
                        autoComplete="off"
                        className={inputClassName}
                      />
                    </FormField>

                    <FormField
                      label="Student name"
                      required
                    >
                      <input
                        value={form.studentName}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            studentName:
                              event.target.value,
                          }))
                        }
                        placeholder="Full name"
                        autoComplete="name"
                        className={inputClassName}
                      />
                    </FormField>

                    <FormField
                      label="Level"
                      required
                    >
                      <select
                        value={form.level}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            level:
                              event.target.value,
                          }))
                        }
                        className={inputClassName}
                      >
                        <option value="">
                          Select level
                        </option>

                        {levels.map((item) => (
                          <option
                            key={item}
                            value={item}
                          >
                            Level {item}
                          </option>
                        ))}
                      </select>
                    </FormField>

                    <FormField
                      label="Programme"
                      required
                    >
                      <input
                        list="student-programmes"
                        value={form.programme}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            programme:
                              event.target.value,
                          }))
                        }
                        placeholder="e.g. Medicine"
                        className={inputClassName}
                      />

                      <datalist id="student-programmes">
                        {programmes.map((item) => (
                          <option
                            key={item}
                            value={item}
                          />
                        ))}
                      </datalist>
                    </FormField>

                    <FormField
                      label="Gender"
                      required
                    >
                      <select
                        value={form.gender}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            gender:
                              event.target.value,
                          }))
                        }
                        className={inputClassName}
                      >
                        <option value="">
                          Select gender
                        </option>
                        <option value="male">
                          Male
                        </option>
                        <option value="female">
                          Female
                        </option>
                      </select>
                    </FormField>

                    <FormField label="Phone">
                      <input
                        type="tel"
                        value={form.phone}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            phone:
                              event.target.value,
                          }))
                        }
                        placeholder="Optional"
                        autoComplete="tel"
                        className={inputClassName}
                      />
                    </FormField>

                  </div>

                  {createError && (
                    <div className="flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50 px-3.5 py-3 text-[10px] font-semibold leading-4 text-rose-700">
                      <CircleX className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      {createError}
                    </div>
                  )}

                  <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
                    <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">
                      After creation
                    </p>

                    <p className="mt-1 text-[10px] leading-4 text-slate-500">
                      The student will be eligible for accommodation
                      and receive a unique one-time access code.
                    </p>
                  </div>

                  <div className="flex justify-end gap-2 border-t border-slate-100 pt-5">

                    <button
                      type="button"
                      onClick={closeAddStudent}
                      disabled={creating}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[10px] font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      disabled={creating}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#173f35] px-5 py-2.5 text-[10px] font-bold text-white transition hover:bg-[#102e27] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {creating ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Creating...
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" />
                          Create student
                        </>
                      )}
                    </button>

                  </div>

                </form>
              </>
            ) : (
              <div className="p-6">

                <div className="flex items-start justify-between">

                  <div className="flex items-center gap-3">

                    <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                      <CheckCircle2 className="h-5 w-5" />
                    </div>

                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Student created
                      </h2>

                      <p className="mt-0.5 text-[10px] text-slate-400">
                        The student has been added successfully
                      </p>
                    </div>

                  </div>

                  <button
                    type="button"
                    onClick={closeAddStudent}
                    className="grid h-8 w-8 place-items-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>

                </div>

                <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5">

                  <div className="flex items-center gap-3">

                    <StudentAvatar
                      name={createdStudent.student_name}
                    />

                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {createdStudent.student_name}
                      </p>

                      <p className="mt-0.5 text-[10px] font-medium text-slate-400">
                        {createdStudent.student_id}
                      </p>
                    </div>

                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-2">

                    <MiniDetail
                      label="Level"
                      value={`Level ${createdStudent.level}`}
                    />

                    <MiniDetail
                      label="Programme"
                      value={createdStudent.programme}
                    />

                    <MiniDetail
                      label="Gender"
                      value={
                        createdStudent.gender
                          ? capitalize(
                              createdStudent.gender
                            )
                          : "Not recorded"
                      }
                    />

                    <MiniDetail
                      label="Status"
                      value="Pending activation"
                    />

                  </div>

                </div>

                <div className="mt-5 rounded-2xl border border-[#c8a951]/30 bg-[#c8a951]/[0.06] p-5">

                  <div className="flex items-center justify-between">

                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400">
                        One-time access code
                      </p>

                      <p className="mt-1 text-[9px] text-slate-500">
                        Give this code to the student.
                      </p>
                    </div>

                    <div className="grid h-8 w-8 place-items-center rounded-lg bg-white text-[#173f35] shadow-sm">
                      <Clipboard className="h-3.5 w-3.5" />
                    </div>

                  </div>

                  <div className="mt-4 flex items-center gap-2">

                    <div className="flex-1 rounded-xl border border-[#c8a951]/30 bg-white px-4 py-3 text-center font-mono text-lg font-bold tracking-[0.18em] text-[#173f35]">
                      {createdStudent.access_code}
                    </div>

                    <button
                      type="button"
                      onClick={copyAccessCode}
                      className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#173f35] text-white transition hover:bg-[#102e27]"
                      title="Copy access code"
                    >
                      {copied ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Clipboard className="h-4 w-4" />
                      )}
                    </button>

                  </div>

                  <p className="mt-3 text-[9px] leading-4 text-slate-500">
                    This code is shown now because it is the
                    student's initial credential. It is not exposed
                    in the student directory.
                  </p>

                </div>

                <div className="mt-5 flex justify-end">

                  <button
                    type="button"
                    onClick={closeAddStudent}
                    className="rounded-xl bg-[#173f35] px-5 py-2.5 text-[10px] font-bold text-white transition hover:bg-[#102e27]"
                  >
                    Done
                  </button>

                </div>

              </div>
            )}

          </div>
        </div>
      )}
    </>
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

      <td className="px-4 py-4">
        <div className="text-xs font-bold text-slate-800">
          Level {student.level}
        </div>

        <div className="mt-0.5 max-w-[190px] truncate text-[10px] text-slate-400">
          {student.programme}
        </div>
      </td>

      <td className="px-4 py-4">
        <GenderBadge gender={student.gender} />
      </td>

      <td className="px-4 py-4">
        <EligibilityBadge
          eligible={student.eligible}
        />
      </td>

      <td className="px-4 py-4">
        <ActivationBadge
          activated={student.activated}
        />
      </td>

      <td className="px-4 py-4">
        <AllocationBadge
          allocated={student.allocated}
        />
      </td>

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
   FORM FIELD
============================================================ */

function FormField({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">

      <span className="mb-1.5 block text-[8px] font-bold uppercase tracking-[0.12em] text-slate-400">
        {label}
        {required && (
          <span className="ml-1 text-rose-500">
            *
          </span>
        )}
      </span>

      {children}

    </label>
  );
}

const inputClassName =
  "h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[10px] font-semibold text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#173f35]/30 focus:ring-4 focus:ring-[#173f35]/[0.05]";

/* ============================================================
   BADGES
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

function MiniDetail({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl bg-white px-3 py-2">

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

function capitalize(value: string) {
  return (
    value.charAt(0).toUpperCase() +
    value.slice(1)
  );
}