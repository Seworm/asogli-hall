"use client";

import { useState } from "react";

type AllocationReport = {
  studentId: string;
  studentName: string;
  level: number | "";
  programme: string;
  gender: string;
  block: string;
  room: string;
  bed: number;
  allocatedAt: string;
};

type UnallocatedReport = {
  studentId: string;
  studentName: string;
  level: number;
  programme: string;
  gender: string;
  activated: string;
};

type ReportData = {
  generatedAt: string;
  allocations: AllocationReport[];
  unallocated: UnallocatedReport[];
};

function escapeCsv(value: unknown) {
  const text = String(value ?? "");

  if (
    text.includes(",") ||
    text.includes('"') ||
    text.includes("\n")
  ) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

function downloadCsv(
  filename: string,
  rows: Record<string, unknown>[]
) {
  if (rows.length === 0) {
    return;
  }

  const headers = Object.keys(rows[0]);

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
  anchor.download = filename;

  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  URL.revokeObjectURL(url);
}

export default function ReportActions({
  data,
}: {
  data: ReportData;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  function printReport() {
    window.print();
  }

  function exportAllocations() {
    downloadCsv(
      "asogli-active-allocations.csv",
      data.allocations.map((row) => ({
        "Student ID": row.studentId,
        "Student Name": row.studentName,
        Level: row.level,
        Programme: row.programme,
        Gender: row.gender,
        Block: row.block,
        Room: row.room,
        Bed: row.bed,
        "Allocated At": row.allocatedAt,
      }))
    );

    setMenuOpen(false);
  }

  function exportUnallocated() {
    downloadCsv(
      "asogli-unallocated-students.csv",
      data.unallocated.map((row) => ({
        "Student ID": row.studentId,
        "Student Name": row.studentName,
        Level: row.level,
        Programme: row.programme,
        Gender: row.gender,
        Activation: row.activated,
      }))
    );

    setMenuOpen(false);
  }

  return (
    <div className="relative flex gap-2 print:hidden">
      <button
        type="button"
        onClick={printReport}
        className="rounded-lg border bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-50"
      >
        Print report
      </button>

      <button
        type="button"
        onClick={() => setMenuOpen((value) => !value)}
        className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white"
      >
        Export
      </button>

      {menuOpen && (
        <div className="absolute right-0 top-full z-20 mt-2 w-64 rounded-xl border bg-white p-2 shadow-lg">
          <button
            type="button"
            onClick={exportAllocations}
            className="block w-full rounded-lg px-4 py-3 text-left text-sm hover:bg-slate-50"
          >
            Active allocation CSV
          </button>

          <button
            type="button"
            onClick={exportUnallocated}
            className="block w-full rounded-lg px-4 py-3 text-left text-sm hover:bg-slate-50"
          >
            Unallocated students CSV
          </button>
        </div>
      )}
    </div>
  );
}