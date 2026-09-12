import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (
    !profile ||
    !profile.is_active ||
    !["admin", "super_admin"].includes(profile.role)
  ) {
    redirect("/student");
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="flex min-h-screen">
        <aside className="hidden w-64 shrink-0 border-r bg-white lg:block">
          <div className="border-b px-6 py-6">
            <div className="text-xs font-semibold uppercase tracking-widest text-slate-500">
              University of Health and Allied Sciences
            </div>

            <div className="mt-2 text-xl font-bold">
              Asogli Hall
            </div>

            <div className="mt-1 text-sm text-slate-500">
              Administration
            </div>
          </div>

          <nav className="space-y-1 p-4">
            <NavLink href="/admin/dashboard" label="Dashboard" />
            <NavLink href="/admin/students" label="Students" />
            <NavLink href="/admin/rooms" label="Rooms & Beds" />
            <NavLink href="/admin/allocations" label="Allocations" />
            <NavLink href="/admin/reports" label="Reports" />
          </nav>

          <div className="absolute bottom-0 w-64 border-t bg-white p-4">
            <div className="truncate text-sm font-semibold">
              {profile.full_name}
            </div>
            <div className="mt-1 text-xs uppercase text-slate-500">
              {profile.role}
            </div>

            <form action="/api/auth/logout" method="POST" className="mt-4">
              <button
                type="submit"
                className="w-full rounded-lg border px-3 py-2 text-sm font-medium hover:bg-slate-50"
              >
                Sign out
              </button>
            </form>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <header className="border-b bg-white px-6 py-4 lg:px-8">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-medium text-slate-500">
                  Asogli Hall Management
                </div>
                <h1 className="text-xl font-bold">Administration</h1>
              </div>

              <div className="text-right">
                <div className="text-sm font-semibold">
                  {profile.full_name}
                </div>
                <div className="text-xs uppercase text-slate-500">
                  {profile.role}
                </div>
              </div>
            </div>
          </header>

          <div className="p-6 lg:p-8">{children}</div>
        </main>
      </div>
    </div>
  );
}

function NavLink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  return (
    <Link
  href="/admin/audit"
  className="block rounded-lg px-3 py-2 text-sm font-medium hover:bg-slate-100"
>
  Audit Logs
</Link>
  );
}