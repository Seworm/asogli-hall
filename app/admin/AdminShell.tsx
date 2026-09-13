"use client";

import { useState } from "react";
import {
  Menu,
  X,
} from "lucide-react";
import AdminSidebar from "./AdminSidebar";

type AdminShellProps = {
  children: React.ReactNode;
  fullName: string;
  role: string;
};

export default function AdminShell({
  children,
  fullName,
  role,
}: AdminShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebarWidth = collapsed
    ? "lg:pl-[88px]"
    : "lg:pl-[272px]";

  return (
    <div className="min-h-screen bg-[#f7f8fc] text-slate-900">
      {/* Desktop sidebar */}
      <AdminSidebar
        fullName={fullName}
        role={role}
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
        mobileOpen={mobileOpen}
        onMobileOpenChange={setMobileOpen}
      />

      {/* Main application */}
      <main
        className={[
          "min-h-screen transition-[padding] duration-300 ease-out",
          sidebarWidth,
        ].join(" ")}
      >
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 px-4 py-3 backdrop-blur-xl lg:hidden">
          <div className="flex items-center justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#173f35] shadow-sm">
                <svg
                  viewBox="0 0 48 48"
                  className="h-6 w-6"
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
                    strokeLinejoin="round"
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

              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-tight text-[#173f35]">
                  Asogli Hall
                </p>

                <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                  Administration
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open administration menu"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-[#173f35]/20 hover:bg-slate-50 hover:text-[#173f35]"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Page content */}
        <div className="min-w-0 px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
          {children}
        </div>
      </main>

      {/* Mobile close layer */}
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close administration menu"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm lg:hidden"
        />
      )}
    </div>
  );
}