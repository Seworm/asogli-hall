"use client";

import {
  Activity,
  BedDouble,
  Building2,
  ClipboardList,
  FileBarChart,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  MapPinned,
  Printer,
  Search,
  ShieldAlert,
  Users,
  UserCheck,
  UserRoundX,
  VenusAndMars,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";

type ReportData = {
  generatedAt: string;

  students: {
    id: string;
    studentId: string;
    studentName: string;
    level: number;
    programme: string;
    gender: "male" | "female" | null;
    eligible: boolean;
    active: boolean;
    activated: boolean;
    allocated: boolean;
    block: string | null;
    room: string | null;
    bed: number | null;
  }[];

  allocations: {
    allocationId: string;
    studentId: string;
    studentName: string;
    level: number | null;
    programme: string;
    gender: "male" | "female" | null;
    block: string;
    blockName: string;
    room: string;
    bed: number;
    allocatedAt: string;
  }[];

  unallocated: {
    studentId: string;
    studentName: string;
    level: number;
    programme: string;
    gender: "male" | "female" | null;
    activated: boolean;
  }[];

  blocks: {
    id: string;
    code: string;
    name: string;
    roomCount: number;
    bedCount: number;
    occupied: number;
    available: number;
    maintenance: number;
    inactive: number;
    occupancyRate: number;
  }[];

  rooms: {
    id: string;
    block: string;
    blockName: string;
    floor: string;
    roomNumber: string;
    roomCode: string;
    capacity: number;
    genderRule: string;
    status: string;
    occupied: number;
    available: number;
    maintenance: number;
    inactive: number;
    occupancyRate: number;
  }[];

  beds: {
    id: string;
    bedCode: string;
    bedNumber: number;
    status: string;
    roomCode: string;
    roomNumber: string;
    block: string;
    occupantName: string | null;
    occupantId: string | null;
  }[];

  summary: {
    totalStudents: number;
    eligibleStudents: number;
    activatedStudents: number;
    activeAllocations: number;
    unallocatedStudents: number;

    totalBeds: number;
    occupiedBeds: number;
    availableBeds: number;
    maintenanceBeds: number;
    inactiveBeds: number;

    totalRooms: number;
    activeRooms: number;
    reservedRooms: number;
    maintenanceRooms: number;
    inactiveRooms: number;

    maleStudents: number;
    femaleStudents: number;
    unknownGender: number;

    activationRate: number;
    allocationRate: number;
    occupancyRate: number;
    genderCompletionRate: number;
  };
};

type ReportKey =
  | "executive"
  | "students"
  | "allocations"
  | "unallocated"
  | "blocks"
  | "rooms"
  | "beds"
  | "gender"
  | "activation"
  | "capacity"
  | "exceptions";

const REPORTS: {
  key: ReportKey;
  title: string;
  description: string;
  icon: typeof LayoutDashboard;
}[] = [
  {
    key: "executive",
    title: "Executive Summary",
    description: "High-level accommodation position",
    icon: LayoutDashboard,
  },
  {
    key: "students",
    title: "Student Register",
    description: "Complete student accommodation register",
    icon: GraduationCap,
  },
  {
    key: "allocations",
    title: "Allocation Register",
    description: "Students currently allocated beds",
    icon: ClipboardList,
  },
  {
    key: "unallocated",
    title: "Unallocated Students",
    description: "Eligible students without accommodation",
    icon: UserRoundX,
  },
  {
    key: "blocks",
    title: "Block Report",
    description: "Occupancy by hall block",
    icon: Building2,
  },
  {
    key: "rooms",
    title: "Room Report",
    description: "Room-level capacity and status",
    icon: MapPinned,
  },
  {
    key: "beds",
    title: "Bed Inventory",
    description: "Physical bed status",
    icon: BedDouble,
  },
  {
    key: "gender",
    title: "Gender Report",
    description: "Gender distribution and data quality",
    icon: VenusAndMars,
  },
  {
    key: "activation",
    title: "Activation Report",
    description: "Student account activation",
    icon: UserCheck,
  },
  {
    key: "capacity",
    title: "Capacity Report",
    description: "Hall-wide accommodation capacity",
    icon: Activity,
  },
  {
    key: "exceptions",
    title: "Exception Report",
    description: "Issues requiring administrative attention",
    icon: ShieldAlert,
  },
];

export default function ReportCentre({
  data,
}: {
  data: ReportData;
}) {
  const [selectedReport, setSelectedReport] =
    useState<ReportKey>("executive");

  const [search, setSearch] = useState("");
  const [blockFilter, setBlockFilter] = useState("all");
  const [genderFilter, setGenderFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const report = REPORTS.find(
    (item) => item.key === selectedReport
  )!;

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();

    return data.students.filter((student) => {
      const matchesSearch =
        !query ||
        student.studentId.toLowerCase().includes(query) ||
        student.studentName.toLowerCase().includes(query) ||
        student.programme.toLowerCase().includes(query);

      const matchesBlock =
        blockFilter === "all" ||
        student.block === blockFilter;

      const matchesGender =
        genderFilter === "all" ||
        student.gender === genderFilter;

      return matchesSearch && matchesBlock && matchesGender;
    });
  }, [data.students, search, blockFilter, genderFilter]);

  const filteredAllocations = useMemo(() => {
    const query = search.trim().toLowerCase();

    return data.allocations.filter((allocation) => {
      const matchesSearch =
        !query ||
        allocation.studentId.toLowerCase().includes(query) ||
        allocation.studentName.toLowerCase().includes(query) ||
        allocation.room.toLowerCase().includes(query) ||
        allocation.block.toLowerCase().includes(query);

      const matchesBlock =
        blockFilter === "all" ||
        allocation.block === blockFilter;

      const matchesGender =
        genderFilter === "all" ||
        allocation.gender === genderFilter;

      return matchesSearch && matchesBlock && matchesGender;
    });
  }, [
    data.allocations,
    search,
    blockFilter,
    genderFilter,
  ]);

  const filteredUnallocated = useMemo(() => {
    const query = search.trim().toLowerCase();

    return data.unallocated.filter((student) => {
      const matchesSearch =
        !query ||
        student.studentId.toLowerCase().includes(query) ||
        student.studentName.toLowerCase().includes(query) ||
        student.programme.toLowerCase().includes(query);

      const matchesGender =
        genderFilter === "all" ||
        student.gender === genderFilter;

      return matchesSearch && matchesGender;
    });
  }, [data.unallocated, search, genderFilter]);

  function clearFilters() {
    setSearch("");
    setBlockFilter("all");
    setGenderFilter("all");
    setStatusFilter("all");
  }

  function printReport() {
    window.print();
  }

  function exportCurrentReport() {
    let rows: Record<string, unknown>[] = [];

    switch (selectedReport) {
      case "students":
        rows = filteredStudents.map((student) => ({
          "Student ID": student.studentId,
          "Student Name": student.studentName,
          Level: student.level,
          Programme: student.programme,
          Gender: student.gender ?? "Not recorded",
          Eligible: student.eligible ? "Yes" : "No",
          Activated: student.activated ? "Yes" : "No",
          Allocated: student.allocated ? "Yes" : "No",
          Block: student.block ?? "",
          Room: student.room ?? "",
          Bed: student.bed ?? "",
        }));
        break;

      case "allocations":
        rows = filteredAllocations.map((item) => ({
          "Student ID": item.studentId,
          "Student Name": item.studentName,
          Level: item.level ?? "",
          Programme: item.programme,
          Gender: item.gender ?? "Not recorded",
          Block: item.block,
          Room: item.room,
          Bed: item.bed,
          "Allocated At": item.allocatedAt,
        }));
        break;

      case "unallocated":
        rows = filteredUnallocated.map((item) => ({
          "Student ID": item.studentId,
          "Student Name": item.studentName,
          Level: item.level,
          Programme: item.programme,
          Gender: item.gender ?? "Not recorded",
          Activated: item.activated ? "Yes" : "No",
        }));
        break;

      case "blocks":
        rows = data.blocks.map((item) => ({
          Block: item.code,
          Name: item.name,
          Rooms: item.roomCount,
          Beds: item.bedCount,
          Occupied: item.occupied,
          Available: item.available,
          Maintenance: item.maintenance,
          Inactive: item.inactive,
          "Occupancy %": item.occupancyRate,
        }));
        break;

      case "rooms":
        rows = data.rooms
          .filter(
            (room) =>
              blockFilter === "all" ||
              room.block === blockFilter
          )
          .filter(
            (room) =>
              statusFilter === "all" ||
              room.status === statusFilter
          )
          .map((room) => ({
            Block: room.block,
            Floor: room.floor,
            Room: room.roomNumber,
            Capacity: room.capacity,
            Occupied: room.occupied,
            Available: room.available,
            Maintenance: room.maintenance,
            Inactive: room.inactive,
            Status: room.status,
            "Gender Rule": room.genderRule,
            "Occupancy %": room.occupancyRate,
          }));
        break;

      case "beds":
        rows = data.beds
          .filter(
            (bed) =>
              blockFilter === "all" ||
              bed.block === blockFilter
          )
          .filter(
            (bed) =>
              statusFilter === "all" ||
              bed.status === statusFilter
          )
          .map((bed) => ({
            "Bed Code": bed.bedCode,
            Block: bed.block,
            Room: bed.roomCode,
            Status: bed.status,
            "Student ID": bed.occupantId ?? "",
            "Student Name": bed.occupantName ?? "",
          }));
        break;

      case "gender":
        rows = [
          {
            Category: "Male",
            Students: data.summary.maleStudents,
          },
          {
            Category: "Female",
            Students: data.summary.femaleStudents,
          },
          {
            Category: "Not recorded",
            Students: data.summary.unknownGender,
          },
        ];
        break;

      case "activation":
        rows = [
          {
            Category: "Eligible",
            Count: data.summary.eligibleStudents,
          },
          {
            Category: "Activated",
            Count: data.summary.activatedStudents,
          },
          {
            Category: "Not activated",
            Count:
              data.summary.eligibleStudents -
              data.summary.activatedStudents,
          },
          {
            Category: "Activation rate",
            Count: `${data.summary.activationRate}%`,
          },
        ];
        break;

      case "capacity":
        rows = [
          {
            Category: "Total beds",
            Count: data.summary.totalBeds,
          },
          {
            Category: "Occupied beds",
            Count: data.summary.occupiedBeds,
          },
          {
            Category: "Available beds",
            Count: data.summary.availableBeds,
          },
          {
            Category: "Maintenance beds",
            Count: data.summary.maintenanceBeds,
          },
          {
            Category: "Inactive beds",
            Count: data.summary.inactiveBeds,
          },
          {
            Category: "Occupancy rate",
            Count: `${data.summary.occupancyRate}%`,
          },
        ];
        break;

      case "exceptions":
        rows = [
          {
            Exception: "Unallocated eligible students",
            Count: data.summary.unallocatedStudents,
          },
          {
            Exception: "Students without gender",
            Count: data.summary.unknownGender,
          },
          {
            Exception: "Beds under maintenance",
            Count: data.summary.maintenanceBeds,
          },
          {
            Exception: "Inactive beds",
            Count: data.summary.inactiveBeds,
          },
          {
            Exception: "Rooms under maintenance",
            Count: data.summary.maintenanceRooms,
          },
          {
            Exception: "Inactive rooms",
            Count: data.summary.inactiveRooms,
          },
        ];
        break;

      default:
        rows = [
          {
            Metric: "Eligible students",
            Value: data.summary.eligibleStudents,
          },
          {
            Metric: "Activated students",
            Value: data.summary.activatedStudents,
          },
          {
            Metric: "Active allocations",
            Value: data.summary.activeAllocations,
          },
          {
            Metric: "Unallocated students",
            Value: data.summary.unallocatedStudents,
          },
          {
            Metric: "Total beds",
            Value: data.summary.totalBeds,
          },
          {
            Metric: "Occupied beds",
            Value: data.summary.occupiedBeds,
          },
          {
            Metric: "Available beds",
            Value: data.summary.availableBeds,
          },
          {
            Metric: "Occupancy rate",
            Value: `${data.summary.occupancyRate}%`,
          },
        ];
    }

    if (rows.length === 0) return;

    const headers = Object.keys(rows[0]);

    const escapeCsv = (value: unknown) => {
      const text = String(value ?? "");

      if (
        text.includes(",") ||
        text.includes('"') ||
        text.includes("\n")
      ) {
        return `"${text.replace(/"/g, '""')}"`;
      }

      return text;
    };

    const csv = [
      headers.map(escapeCsv).join(","),
      ...rows.map((row) =>
        headers
          .map((header) => escapeCsv(row[header]))
          .join(",")
      ),
    ].join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = `asogli-${selectedReport}-report.csv`;

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    URL.revokeObjectURL(url);
  }

  const hasFilters =
    search ||
    blockFilter !== "all" ||
    genderFilter !== "all" ||
    statusFilter !== "all";

  return (
    <div
      id="admin-report"
      className="space-y-6"
    >
      <section className="overflow-hidden rounded-3xl bg-[#173f35] text-white shadow-sm print:hidden">
        <div className="relative p-6 sm:p-8">
          <div className="absolute right-0 top-0 h-56 w-56 rounded-bl-full bg-[#c8a951]/10" />

          <div className="relative">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#c8a951]">
                  Administrative intelligence
                </div>

                <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">
                  Reports Centre
                </h1>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-white/70">
                  View, filter, print and export operational
                  accommodation reports for Asogli Hall.
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={printReport}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-[#173f35] transition hover:bg-slate-100"
                >
                  <Printer className="h-4 w-4" />
                  Print
                </button>

                <button
                  type="button"
                  onClick={exportCurrentReport}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#c8a951] px-4 py-3 text-sm font-bold text-[#173f35] transition hover:brightness-95"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  Export CSV
                </button>
              </div>
            </div>

            <div className="mt-6 text-xs text-white/50">
              Generated{" "}
              {new Intl.DateTimeFormat("en-GB", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "UTC",
              }).format(new Date(data.generatedAt))}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="space-y-3 print:hidden">
          <div className="px-1">
            <p className="text-xs font-black uppercase tracking-[0.16em] text-[#c8a951]">
              Report categories
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Select a report to inspect.
            </p>
          </div>

          <div className="space-y-2">
            {REPORTS.map((item) => {
              const Icon = item.icon;
              const active =
                selectedReport === item.key;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setSelectedReport(item.key);
                    clearFilters();
                  }}
                  className={`w-full rounded-2xl border p-4 text-left transition ${
                    active
                      ? "border-[#173f35] bg-[#173f35] text-white shadow-md"
                      : "border-slate-200 bg-white hover:border-[#173f35]/30 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        active
                          ? "bg-white/10 text-[#c8a951]"
                          : "bg-slate-100 text-[#173f35]"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>

                    <div className="min-w-0">
                      <p className="text-sm font-bold">
                        {item.title}
                      </p>

                      <p
                        className={`mt-1 text-xs leading-5 ${
                          active
                            ? "text-white/60"
                            : "text-slate-500"
                        }`}
                      >
                        {item.description}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        <main className="min-w-0">
          <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 p-5 sm:p-6 print:border-black">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#c8a951]">
                    Current report
                  </p>

                  <h2 className="mt-1 flex items-center gap-2 text-2xl font-black text-slate-950">
                    <FileBarChart className="h-6 w-6 text-[#173f35] print:hidden" />
                    {report.title}
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    {report.description}
                  </p>
                </div>

                <div className="flex items-center gap-2 print:hidden">
                  <button
                    type="button"
                    onClick={printReport}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="h-4 w-4" />
                    Print
                  </button>

                  <button
                    type="button"
                    onClick={exportCurrentReport}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#173f35] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#102e27]"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    Export
                  </button>
                </div>
              </div>

              {(selectedReport === "students" ||
                selectedReport === "allocations" ||
                selectedReport === "unallocated" ||
                selectedReport === "rooms" ||
                selectedReport === "beds") && (
                <div className="mt-6 flex flex-col gap-3 rounded-2xl bg-slate-50 p-4 sm:flex-row sm:flex-wrap">
                  <div className="relative min-w-[240px] flex-1">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                    <input
                      value={search}
                      onChange={(event) =>
                        setSearch(event.target.value)
                      }
                      placeholder="Search student, room or programme..."
                      className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#173f35]"
                    />
                  </div>

                  {(selectedReport === "students" ||
                    selectedReport === "allocations" ||
                    selectedReport === "rooms" ||
                    selectedReport === "beds") && (
                    <select
                      value={blockFilter}
                      onChange={(event) =>
                        setBlockFilter(event.target.value)
                      }
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium outline-none focus:border-[#173f35]"
                    >
                      <option value="all">
                        All blocks
                      </option>

                      {data.blocks.map((block) => (
                        <option
                          key={block.code}
                          value={block.code}
                        >
                          {block.code}
                        </option>
                      ))}
                    </select>
                  )}

                  {(selectedReport === "students" ||
                    selectedReport === "allocations" ||
                    selectedReport === "unallocated") && (
                    <select
                      value={genderFilter}
                      onChange={(event) =>
                        setGenderFilter(event.target.value)
                      }
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium outline-none focus:border-[#173f35]"
                    >
                      <option value="all">
                        All genders
                      </option>
                      <option value="male">
                        Male
                      </option>
                      <option value="female">
                        Female
                      </option>
                    </select>
                  )}

                  {(selectedReport === "rooms" ||
                    selectedReport === "beds") && (
                    <select
                      value={statusFilter}
                      onChange={(event) =>
                        setStatusFilter(event.target.value)
                      }
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium outline-none focus:border-[#173f35]"
                    >
                      <option value="all">
                        All statuses
                      </option>
                      <option value="active">
                        Active
                      </option>
                      <option value="available">
                        Available
                      </option>
                      <option value="occupied">
                        Occupied
                      </option>
                      <option value="reserved">
                        Reserved
                      </option>
                      <option value="maintenance">
                        Maintenance
                      </option>
                      <option value="inactive">
                        Inactive
                      </option>
                    </select>
                  )}

                  {hasFilters && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-100"
                    >
                      <X className="h-4 w-4" />
                      Clear
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="p-5 sm:p-6">
              {selectedReport === "executive" && (
                <ExecutiveReport data={data} />
              )}

              {selectedReport === "students" && (
                <StudentReport rows={filteredStudents} />
              )}

              {selectedReport === "allocations" && (
                <AllocationReport rows={filteredAllocations} />
              )}

              {selectedReport === "unallocated" && (
                <UnallocatedReport rows={filteredUnallocated} />
              )}

              {selectedReport === "blocks" && (
                <BlockReport rows={data.blocks} />
              )}

              {selectedReport === "rooms" && (
                <RoomReport
                  rows={data.rooms.filter(
                    (room) =>
                      (blockFilter === "all" ||
                        room.block === blockFilter) &&
                      (statusFilter === "all" ||
                        room.status === statusFilter)
                  )}
                />
              )}

              {selectedReport === "beds" && (
                <BedReport
                  rows={data.beds.filter(
                    (bed) =>
                      (blockFilter === "all" ||
                        bed.block === blockFilter) &&
                      (statusFilter === "all" ||
                        bed.status === statusFilter)
                  )}
                />
              )}

              {selectedReport === "gender" && (
                <GenderReport data={data} />
              )}

              {selectedReport === "activation" && (
                <ActivationReport data={data} />
              )}

              {selectedReport === "capacity" && (
                <CapacityReport data={data} />
              )}

              {selectedReport === "exceptions" && (
                <ExceptionReport data={data} />
              )}
            </div>
          </section>
        </main>
      </div>

      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
          }

          body {
            background: white !important;
          }

          body * {
            visibility: hidden;
          }

          #admin-report,
          #admin-report * {
            visibility: visible;
          }

          #admin-report {
            position: absolute;
            inset: 0;
            width: 100%;
            margin: 0;
            padding: 0;
          }

          #admin-report .print\\:hidden {
            display: none !important;
          }

          table {
            page-break-inside: auto;
          }

          tr {
            page-break-inside: avoid;
            page-break-after: auto;
          }
        }
      `}</style>
    </div>
  );
}

function ExecutiveReport({
  data,
}: {
  data: ReportData;
}) {
  const cards = [
    ["Eligible students", data.summary.eligibleStudents],
    ["Activated", data.summary.activatedStudents],
    ["Allocated", data.summary.activeAllocations],
    ["Unallocated", data.summary.unallocatedStudents],
    ["Total beds", data.summary.totalBeds],
    ["Occupied beds", data.summary.occupiedBeds],
    ["Available beds", data.summary.availableBeds],
    ["Total rooms", data.summary.totalRooms],
  ];

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([label, value]) => (
          <MetricCard
            key={String(label)}
            label={String(label)}
            value={Number(value)}
          />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <ProgressCard
          title="Activation rate"
          value={data.summary.activationRate}
          detail={`${data.summary.activatedStudents} of ${data.summary.eligibleStudents}`}
        />

        <ProgressCard
          title="Allocation rate"
          value={data.summary.allocationRate}
          detail={`${data.summary.activeAllocations} of ${data.summary.eligibleStudents}`}
        />

        <ProgressCard
          title="Bed occupancy"
          value={data.summary.occupancyRate}
          detail={`${data.summary.occupiedBeds} of ${data.summary.totalBeds}`}
        />
      </div>

      <div>
        <SectionTitle title="Block position" />

        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Block</th>
                <th className="px-4 py-3">Rooms</th>
                <th className="px-4 py-3">Beds</th>
                <th className="px-4 py-3">Occupied</th>
                <th className="px-4 py-3">Available</th>
                <th className="px-4 py-3">Occupancy</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {data.blocks.map((block) => (
                <tr key={block.id}>
                  <td className="px-4 py-3 font-bold text-[#173f35]">
                    {block.code}
                  </td>
                  <td className="px-4 py-3">
                    {block.roomCount}
                  </td>
                  <td className="px-4 py-3">
                    {block.bedCount}
                  </td>
                  <td className="px-4 py-3 font-bold">
                    {block.occupied}
                  </td>
                  <td className="px-4 py-3 text-emerald-700">
                    {block.available}
                  </td>
                  <td className="px-4 py-3 font-bold">
                    {block.occupancyRate}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StudentReport({
  rows,
}: {
  rows: ReportData["students"];
}) {
  return (
    <ReportTable
      headers={[
        "Student ID",
        "Name",
        "Level",
        "Programme",
        "Gender",
        "Activated",
        "Allocated",
        "Room",
        "Bed",
      ]}
      rows={rows.map((student) => [
        student.studentId,
        student.studentName,
        student.level,
        student.programme,
        gender(student.gender),
        student.activated ? "Yes" : "No",
        student.allocated ? "Yes" : "No",
        student.room ?? "—",
        student.bed ?? "—",
      ])}
    />
  );
}

function AllocationReport({
  rows,
}: {
  rows: ReportData["allocations"];
}) {
  return (
    <ReportTable
      headers={[
        "Student ID",
        "Name",
        "Level",
        "Programme",
        "Gender",
        "Block",
        "Room",
        "Bed",
        "Allocated",
      ]}
      rows={rows.map((item) => [
        item.studentId,
        item.studentName,
        item.level ?? "—",
        item.programme,
        gender(item.gender),
        item.block,
        item.room,
        item.bed,
        formatDate(item.allocatedAt),
      ])}
    />
  );
}

function UnallocatedReport({
  rows,
}: {
  rows: ReportData["unallocated"];
}) {
  if (rows.length === 0) {
    return <Empty message="No eligible unallocated students." />;
  }

  return (
    <ReportTable
      headers={[
        "Student ID",
        "Name",
        "Level",
        "Programme",
        "Gender",
        "Activated",
      ]}
      rows={rows.map((item) => [
        item.studentId,
        item.studentName,
        item.level,
        item.programme,
        gender(item.gender),
        item.activated ? "Yes" : "No",
      ])}
    />
  );
}

function BlockReport({
  rows,
}: {
  rows: ReportData["blocks"];
}) {
  return (
    <ReportTable
      headers={[
        "Block",
        "Name",
        "Rooms",
        "Beds",
        "Occupied",
        "Available",
        "Maintenance",
        "Inactive",
        "Occupancy",
      ]}
      rows={rows.map((item) => [
        item.code,
        item.name,
        item.roomCount,
        item.bedCount,
        item.occupied,
        item.available,
        item.maintenance,
        item.inactive,
        `${item.occupancyRate}%`,
      ])}
    />
  );
}

function RoomReport({
  rows,
}: {
  rows: ReportData["rooms"];
}) {
  return (
    <ReportTable
      headers={[
        "Block",
        "Floor",
        "Room",
        "Capacity",
        "Occupied",
        "Available",
        "Maintenance",
        "Inactive",
        "Status",
      ]}
      rows={rows.map((room) => [
        room.block,
        room.floor,
        room.roomNumber,
        room.capacity,
        room.occupied,
        room.available,
        room.maintenance,
        room.inactive,
        room.status,
      ])}
    />
  );
}

function BedReport({
  rows,
}: {
  rows: ReportData["beds"];
}) {
  return (
    <ReportTable
      headers={[
        "Bed",
        "Block",
        "Room",
        "Status",
        "Student ID",
        "Student Name",
      ]}
      rows={rows.map((bed) => [
        bed.bedCode,
        bed.block,
        bed.roomCode,
        bed.status,
        bed.occupantId ?? "—",
        bed.occupantName ?? "—",
      ])}
    />
  );
}

function GenderReport({
  data,
}: {
  data: ReportData;
}) {
  const total = data.summary.eligibleStudents;

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <MetricCard
        label="Male"
        value={data.summary.maleStudents}
        percentage={percent(
          data.summary.maleStudents,
          total
        )}
      />

      <MetricCard
        label="Female"
        value={data.summary.femaleStudents}
        percentage={percent(
          data.summary.femaleStudents,
          total
        )}
      />

      <MetricCard
        label="Not recorded"
        value={data.summary.unknownGender}
        percentage={percent(
          data.summary.unknownGender,
          total
        )}
        warning
      />
    </div>
  );
}

function ActivationReport({
  data,
}: {
  data: ReportData;
}) {
  const notActivated =
    data.summary.eligibleStudents -
    data.summary.activatedStudents;

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <MetricCard
        label="Eligible"
        value={data.summary.eligibleStudents}
      />

      <MetricCard
        label="Activated"
        value={data.summary.activatedStudents}
        percentage={data.summary.activationRate}
      />

      <MetricCard
        label="Not activated"
        value={notActivated}
        warning={notActivated > 0}
      />
    </div>
  );
}

function CapacityReport({
  data,
}: {
  data: ReportData;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <MetricCard
        label="Total beds"
        value={data.summary.totalBeds}
      />

      <MetricCard
        label="Occupied"
        value={data.summary.occupiedBeds}
        percentage={data.summary.occupancyRate}
      />

      <MetricCard
        label="Available"
        value={data.summary.availableBeds}
      />

      <MetricCard
        label="Unavailable"
        value={
          data.summary.maintenanceBeds +
          data.summary.inactiveBeds
        }
        warning
      />
    </div>
  );
}

function ExceptionReport({
  data,
}: {
  data: ReportData;
}) {
  const exceptions = [
    [
      "Unallocated eligible students",
      data.summary.unallocatedStudents,
    ],
    [
      "Students without recorded gender",
      data.summary.unknownGender,
    ],
    [
      "Beds under maintenance",
      data.summary.maintenanceBeds,
    ],
    [
      "Inactive beds",
      data.summary.inactiveBeds,
    ],
    [
      "Rooms under maintenance",
      data.summary.maintenanceRooms,
    ],
    [
      "Inactive rooms",
      data.summary.inactiveRooms,
    ],
  ];

  return (
    <div className="space-y-3">
      {exceptions.map(([label, value]) => {
        const count = Number(value);

        return (
          <div
            key={String(label)}
            className={`flex items-center justify-between rounded-2xl border p-4 ${
              count > 0
                ? "border-amber-200 bg-amber-50"
                : "border-emerald-200 bg-emerald-50"
            }`}
          >
            <div>
              <p className="text-sm font-bold text-slate-900">
                {label}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                {count > 0
                  ? "Requires administrative attention."
                  : "No exception currently recorded."}
              </p>
            </div>

            <span
              className={`text-2xl font-black ${
                count > 0
                  ? "text-amber-700"
                  : "text-emerald-700"
              }`}
            >
              {count}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function MetricCard({
  label,
  value,
  percentage,
  warning = false,
}: {
  label: string;
  value: number;
  percentage?: number;
  warning?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-5 ${
        warning
          ? "border-amber-200 bg-amber-50"
          : "border-slate-200 bg-slate-50"
      }`}
    >
      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
        {label}
      </p>

      <div className="mt-2 flex items-end justify-between gap-3">
        <p className="text-3xl font-black text-slate-950">
          {value}
        </p>

        {percentage !== undefined && (
          <span className="text-xs font-black text-[#173f35]">
            {percentage}%
          </span>
        )}
      </div>

      {percentage !== undefined && (
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-white">
          <div
            className="h-full rounded-full bg-[#173f35]"
            style={{
              width: `${Math.min(
                Math.max(percentage, 0),
                100
              )}%`,
            }}
          />
        </div>
      )}
    </div>
  );
}

function ProgressCard({
  title,
  value,
  detail,
}: {
  title: string;
  value: number;
  detail: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold">
          {title}
        </p>

        <p className="text-2xl font-black text-[#173f35]">
          {value}%
        </p>
      </div>

      <p className="mt-1 text-xs text-slate-500">
        {detail}
      </p>

      <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-[#173f35]"
          style={{
            width: `${Math.min(Math.max(value, 0), 100)}%`,
          }}
        />
      </div>
    </div>
  );
}

function SectionTitle({
  title,
}: {
  title: string;
}) {
  return (
    <h3 className="mb-3 text-lg font-black text-slate-950">
      {title}
    </h3>
  );
}

function ReportTable({
  headers,
  rows,
}: {
  headers: string[];
  rows: (string | number)[][];
}) {
  if (rows.length === 0) {
    return <Empty message="No records match the current filters." />;
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200">
      <table className="w-full min-w-[900px] text-left text-sm">
        <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
          <tr>
            {headers.map((header) => (
              <th
                key={header}
                className="px-4 py-3"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {rows.map((row, rowIndex) => (
            <tr
              key={rowIndex}
              className="hover:bg-slate-50"
            >
              {row.map((cell, cellIndex) => (
                <td
                  key={cellIndex}
                  className="px-4 py-3 text-slate-700"
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Empty({
  message,
}: {
  message: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center">
      <p className="text-sm font-semibold text-slate-500">
        {message}
      </p>
    </div>
  );
}

function gender(
  value: "male" | "female" | null
) {
  if (!value) return "Not recorded";

  return value === "male" ? "Male" : "Female";
}

function percent(
  value: number,
  total: number
) {
  if (!total) return 0;

  return Math.round((value / total) * 100);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(value));
}