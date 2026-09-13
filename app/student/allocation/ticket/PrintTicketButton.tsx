"use client";

import { Printer } from "lucide-react";

export default function PrintTicketButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-xl bg-[#173f35] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#12352d] focus:outline-none focus:ring-2 focus:ring-[#173f35]/30"
    >
      <Printer className="h-4 w-4" />
      Print allocation ticket
    </button>
  );
}