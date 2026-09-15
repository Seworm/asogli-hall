import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AdminManagementPanel from "./AdminManagementPanel";

export default async function AdministratorsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, is_active")
    .eq("id", user.id)
    .single();

  if (
    profileError ||
    !profile ||
    profile.role !== "super_admin" ||
    !profile.is_active
  ) {
    redirect("/admin/dashboard");
  }

  const { data: admins, error } = await supabase.rpc(
    "superadmin_list_admins"
  );

  if (error) {
    throw new Error(error.message);
  }

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[2rem] bg-[#123c32] px-6 py-8 text-white shadow-xl sm:px-8 lg:px-10">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#c8a951]/15 blur-3xl" />
        <div className="absolute -bottom-32 left-1/3 h-64 w-64 rounded-full bg-white/5 blur-3xl" />

        <div className="relative max-w-3xl">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.22em] text-[#d8c47c]">
            Super Admin Control
          </p>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Administrator Management
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70 sm:text-base">
            Manage administrator access, roles and account status without
            exposing Supabase authentication credentials.
          </p>
        </div>
      </section>

      <AdminManagementPanel admins={admins ?? []} />
    </div>
  );
}