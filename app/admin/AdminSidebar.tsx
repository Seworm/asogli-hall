"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Building2,
  ChevronRight,
  ClipboardList,
  FileBarChart,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  ShieldCheck,
  Users,
  UserCog,
  X,
} from "lucide-react";

type AdminSidebarProps = {
  fullName: string;
  role: string;
  collapsed: boolean;
  onCollapsedChange: (value: boolean) => void;
  mobileOpen: boolean;
  onMobileOpenChange: (value: boolean) => void;
};

type NavItem = {
  href: string;
  label: string;
  description: string;
  icon: typeof LayoutDashboard;
};

const primaryNavigation: NavItem[] = [
  {
    href: "/admin/dashboard",
    label: "Overview",
    description: "Command centre",
    icon: LayoutDashboard,
  },
];

const studentNavigation: NavItem[] = [
  {
    href: "/admin/students",
    label: "Students",
    description: "Student directory",
    icon: Users,
  },
  {
    href: "/admin/allocations",
    label: "Allocations",
    description: "Assign & transfer beds",
    icon: ClipboardList,
  },
  {
    href: "/admin/roommates",
    label: "Roommates",
    description: "Preference matching",
    icon: Users,
  },
];

const accommodationNavigation: NavItem[] = [
  {
    href: "/admin/rooms",
    label: "Rooms & Beds",
    description: "Hall inventory",
    icon: Building2,
  },
];

import { LifeBuoy } from "lucide-react";

const reportingNavigation: NavItem[] = [
  {
    href: "/admin/reports",
    label: "Reports",
    description: "Operational reports",
    icon: FileBarChart,
  },
  {
    href: "/admin/support",
    label: "Support Centre",
    description: "Student problem reports",
    icon: LifeBuoy,
  },
  {
    href: "/admin/audit",
    label: "Audit Log",
    description: "System activity",
    icon: ScrollText,
  },
];

const administrationNavigation: NavItem[] = [
  {
    href: "/admin/administrators",
    label: "Administrators",
    description: "Manage system access",
    icon: UserCog,
  },
];

function Brand({
  collapsed,
}: {
  collapsed: boolean;
}) {
  return (
    <Link
      href="/admin/dashboard"
      className={[
        "group flex min-w-0 items-center",
        collapsed
          ? "justify-center"
          : "gap-3",
      ].join(" ")}
    >
      <div className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-[15px] bg-[#173f35] shadow-[0_10px_30px_rgba(0,0,0,0.18)]">
        <div className="absolute inset-0 bg-gradient-to-br from-[#286453] via-[#173f35] to-[#091b17]" />

        <div className="absolute -right-3 -top-3 h-10 w-10 rounded-full bg-[#c8a951]/15 blur-xl" />

        <svg
          viewBox="0 0 48 48"
          className="relative h-7 w-7 transition-transform duration-300 group-hover:scale-105"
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

      {!collapsed && (
        <div className="min-w-0">
          <div className="text-[15px] font-bold tracking-tight text-white">
            Asogli Hall
          </div>

          <div className="mt-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-white/35">
            Administration
          </div>
        </div>
      )}
    </Link>
  );
}

function NavigationGroup({
  title,
  items,
  collapsed,
  pathname,
  onNavigate,
}: {
  title: string;
  items: NavItem[];
  collapsed: boolean;
  pathname: string;
  onNavigate: () => void;
}) {
  return (
    <div className="mb-6">
      {!collapsed ? (
        <div className="mb-2 px-3 text-[9px] font-bold uppercase tracking-[0.2em] text-white/25">
          {title}
        </div>
      ) : (
        <div className="mx-auto mb-3 h-px w-7 bg-white/[0.08]" />
      )}

      <div className="space-y-1">
        {items.map((item) => {
          const Icon = item.icon;

          const active =
            pathname === item.href ||
            pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              title={
                collapsed
                  ? item.label
                  : undefined
              }
              className={[
                "group relative flex min-h-[52px] items-center rounded-[14px]",
                "transition-all duration-200",
                collapsed
                  ? "justify-center px-2"
                  : "gap-3 px-2.5",
                active
                  ? "bg-white/[0.105] text-white"
                  : "text-white/45 hover:bg-white/[0.055] hover:text-white/85",
              ].join(" ")}
            >
              {active && (
                <span className="absolute bottom-2.5 left-0 top-2.5 w-[3px] rounded-r-full bg-[#c8a951] shadow-[0_0_12px_rgba(200,169,81,0.55)]" />
              )}

              <span
                className={[
                  "grid h-9 w-9 shrink-0 place-items-center rounded-[11px]",
                  "transition-all duration-200",
                  active
                    ? "bg-[#c8a951]/15 text-[#dfc676]"
                    : "bg-white/[0.035] text-white/40 group-hover:bg-white/[0.07] group-hover:text-white/75",
                ].join(" ")}
              >
                <Icon className="h-[17px] w-[17px]" />
              </span>

              {!collapsed && (
                <>
                  <span className="min-w-0 flex-1">
                    <span
                      className={[
                        "block truncate text-[12.5px] font-semibold",
                        active
                          ? "text-white"
                          : "text-white/70",
                      ].join(" ")}
                    >
                      {item.label}
                    </span>

                    <span
                      className={[
                        "mt-0.5 block truncate text-[9.5px]",
                        active
                          ? "text-white/40"
                          : "text-white/25",
                      ].join(" ")}
                    >
                      {item.description}
                    </span>
                  </span>

                  <ChevronRight
                    className={[
                      "h-3.5 w-3.5 shrink-0 transition-all duration-200",
                      active
                        ? "translate-x-0 text-[#c8a951]"
                        : "-translate-x-1 text-white/0 group-hover:translate-x-0 group-hover:text-white/20",
                    ].join(" ")}
                  />
                </>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function UserPanel({
  fullName,
  role,
  collapsed,
}: {
  fullName: string;
  role: string;
  collapsed: boolean;
}) {
  const initials =
    fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase() || "AD";

  return (
    <div className="border-t border-white/[0.07] p-3">
      {!collapsed && (
        <div className="mb-3 rounded-[14px] border border-white/[0.06] bg-white/[0.035] p-3">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-40" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>

            <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-white/35">
              System operational
            </span>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <Activity className="h-3.5 w-3.5 text-[#c8a951]" />

            <span className="text-[9px] leading-4 text-white/25">
              Allocation infrastructure online
            </span>
          </div>
        </div>
      )}

      <div
        className={[
          "flex items-center rounded-[14px] bg-white/[0.045] p-2",
          collapsed
            ? "justify-center"
            : "gap-3",
        ].join(" ")}
        title={
          collapsed
            ? fullName
            : undefined
        }
      >
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-gradient-to-br from-[#d9bc68] to-[#8b701d] text-[11px] font-bold text-white shadow-lg">
          {initials}
        </div>

        {!collapsed && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-bold text-white/85">
              {fullName}
            </p>

            <div className="mt-1 flex items-center gap-1.5">
              <ShieldCheck className="h-3 w-3 shrink-0 text-[#c8a951]" />

              <p className="truncate text-[8px] font-bold uppercase tracking-[0.12em] text-white/30">
                {role.replace("_", " ")}
              </p>
            </div>
          </div>
        )}
      </div>

      <form
        action="/api/auth/logout"
        method="POST"
        className="mt-2"
      >
        <button
          type="submit"
          title={
            collapsed
              ? "Sign out"
              : undefined
          }
          className={[
            "flex w-full items-center rounded-[12px] px-3 py-2.5",
            "text-white/30 transition-all duration-200",
            "hover:bg-rose-500/10 hover:text-rose-300",
            collapsed
              ? "justify-center"
              : "gap-3",
          ].join(" ")}
        >
          <LogOut className="h-4 w-4 shrink-0" />

          {!collapsed && (
            <span className="text-[11px] font-semibold">
              Sign out
            </span>
          )}
        </button>
      </form>
    </div>
  );
}

export default function AdminSidebar({
  fullName,
  role,
  collapsed,
  onCollapsedChange,
  mobileOpen,
  onMobileOpenChange,
}: AdminSidebarProps) {
  const pathname = usePathname();

  const closeMobile = () => {
    onMobileOpenChange(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div
        className={[
          "flex h-[82px] shrink-0 items-center border-b border-white/[0.07]",
          collapsed
            ? "justify-center px-3"
            : "px-5",
        ].join(" ")}
      >
        <Brand collapsed={collapsed} />
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-6 [scrollbar-color:rgba(255,255,255,0.12)_transparent] [scrollbar-width:thin]">
        <NavigationGroup
          title="Command"
          items={primaryNavigation}
          collapsed={collapsed}
          pathname={pathname}
          onNavigate={closeMobile}
        />

        <NavigationGroup
          title="Student operations"
          items={studentNavigation}
          collapsed={collapsed}
          pathname={pathname}
          onNavigate={closeMobile}
        />

        <NavigationGroup
          title="Accommodation"
          items={accommodationNavigation}
          collapsed={collapsed}
          pathname={pathname}
          onNavigate={closeMobile}
        />

        <NavigationGroup
          title="Reporting"
          items={reportingNavigation}
          collapsed={collapsed}
          pathname={pathname}
          onNavigate={closeMobile}
        />
        {role === "super_admin" && (
  <NavigationGroup
    title="Administration"
    items={administrationNavigation}
    collapsed={collapsed}
    pathname={pathname}
    onNavigate={closeMobile}
  />
)}
      </div>

      {/* User */}
      <UserPanel
        fullName={fullName}
        role={role}
        collapsed={collapsed}
      />

      {/* Collapse */}
      <div className="hidden border-t border-white/[0.07] p-3 lg:block">
        <button
          type="button"
          onClick={() =>
            onCollapsedChange(!collapsed)
          }
          title={
            collapsed
              ? "Expand sidebar"
              : "Collapse sidebar"
          }
          className={[
            "flex w-full items-center rounded-[12px] px-3 py-2.5",
            "text-white/25 transition-all duration-200",
            "hover:bg-white/[0.05] hover:text-white/75",
            collapsed
              ? "justify-center"
              : "gap-3",
          ].join(" ")}
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <>
              <PanelLeftClose className="h-4 w-4" />

              <span className="text-[10px] font-semibold">
                Collapse sidebar
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop */}
      <aside
        className={[
          "fixed inset-y-0 left-0 z-50 hidden lg:block",
          "border-r border-white/[0.06]",
          "bg-[#081d18]",
          "shadow-[12px_0_45px_rgba(0,0,0,0.08)]",
          "transition-[width] duration-300 ease-out",
          collapsed
            ? "w-[88px]"
            : "w-[272px]",
        ].join(" ")}
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-20 -top-20 h-64 w-64 rounded-full bg-[#1c5b4b]/10 blur-3xl" />

          <div className="absolute -bottom-24 -right-20 h-72 w-72 rounded-full bg-[#c8a951]/[0.035] blur-3xl" />

          <div
            className="absolute inset-0 opacity-[0.025]"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,.7) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.7) 1px, transparent 1px)",
              backgroundSize: "28px 28px",
            }}
          />
        </div>

        <div className="relative h-full">
          {sidebarContent}
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[100] lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={closeMobile}
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
          />

          <aside className="absolute inset-y-0 left-0 w-[290px] bg-[#081d18] shadow-[20px_0_60px_rgba(0,0,0,0.25)]">
            <button
              type="button"
              onClick={closeMobile}
              aria-label="Close navigation"
              className="absolute right-3 top-4 z-20 grid h-9 w-9 place-items-center rounded-xl bg-white/[0.06] text-white/50 transition hover:bg-white/[0.1] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="h-full">
              {sidebarContent}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}