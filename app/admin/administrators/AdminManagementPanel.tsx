"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Crown,
  Shield,
  ShieldCheck,
  UserCog,
  UserPlus,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Admin = {
  id: string;
  email: string;
  full_name: string | null;
  role: "admin" | "super_admin";
  is_active: boolean;
  created_at: string;
};

type Props = {
  admins: Admin[];
};

export default function AdminManagementPanel({ admins }: Props) {
  const router = useRouter();
  const supabase = createClient();

  const [showAdd, setShowAdd] = useState(false);
  const [selectedAdmin, setSelectedAdmin] = useState<Admin | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stats = useMemo(() => {
    const active = admins.filter((admin) => admin.is_active);

    return {
      total: admins.length,
      active: active.length,
      inactive: admins.length - active.length,
      superAdmins: admins.filter(
        (admin) => admin.role === "super_admin" && admin.is_active
      ).length,
      administrators: admins.filter(
        (admin) => admin.role === "admin" && admin.is_active
      ).length,
    };
  }, [admins]);

  async function updateAdmin(
    admin: Admin,
    changes: {
      role?: "admin" | "super_admin";
      is_active?: boolean;
    }
  ) {
    setBusy(true);
    setError(null);
    setMessage(null);

    const { error } = await supabase.rpc("superadmin_update_admin", {
      p_admin_id: admin.id,
      p_role: changes.role ?? null,
      p_is_active:
        changes.is_active === undefined ? null : changes.is_active,
    });

    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }

    setMessage("Administrator access updated successfully.");
    setSelectedAdmin(null);
    setBusy(false);
    router.refresh();
  }

  async function removeAdmin(admin: Admin) {
    if (
      !window.confirm(
        `Remove administrator access for ${admin.email}?`
      )
    ) {
      return;
    }

    setBusy(true);
    setError(null);
    setMessage(null);

    const { error } = await supabase.rpc("superadmin_remove_admin", {
      p_admin_id: admin.id,
    });

    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }

    setMessage("Administrator access revoked.");
    setSelectedAdmin(null);
    setBusy(false);
    router.refresh();
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Administrators"
          value={stats.administrators}
          icon={Shield}
        />

        <StatCard
          label="Super admins"
          value={stats.superAdmins}
          icon={Crown}
        />

        <StatCard
          label="Active accounts"
          value={stats.active}
          icon={CheckCircle2}
        />

        <StatCard
          label="Inactive accounts"
          value={stats.inactive}
          icon={AlertTriangle}
        />
      </div>

      {(message || error) && (
        <div
          className={`rounded-2xl border px-4 py-3 text-sm ${
            error
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          {error || message}
        </div>
      )}

      <section className="overflow-hidden rounded-[1.75rem] border border-[#e7eaf0] bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-[#e7eaf0] p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#667085]">
              Access directory
            </p>

            <h2 className="mt-1 text-xl font-bold text-[#111827]">
              System administrators
            </h2>

            <p className="mt-1 text-sm text-[#667085]">
              Only Super Admins can modify administrative access.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setError(null);
              setMessage(null);
              setShowAdd(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#173f35] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#123329]"
          >
            <UserPlus size={17} />
            Add administrator
          </button>
        </div>

        <div className="divide-y divide-[#eef0f4]">
          {admins.map((admin) => (
            <div
              key={admin.id}
              className="flex flex-col gap-4 p-5 transition hover:bg-[#fafbfc] sm:flex-row sm:items-center sm:justify-between sm:p-6"
            >
              <div className="flex min-w-0 items-center gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#edf4f1] text-[#173f35]">
                  {admin.role === "super_admin" ? (
                    <Crown size={20} />
                  ) : (
                    <ShieldCheck size={20} />
                  )}
                </div>

                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#111827]">
                    {admin.full_name || "Unnamed administrator"}
                  </p>

                  <p className="truncate text-sm text-[#667085]">
                    {admin.email}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    admin.role === "super_admin"
                      ? "bg-[#f8f2df] text-[#8a6c16]"
                      : "bg-[#edf4f1] text-[#173f35]"
                  }`}
                >
                  {admin.role === "super_admin"
                    ? "Super Admin"
                    : "Administrator"}
                </span>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    admin.is_active
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-gray-100 text-gray-500"
                  }`}
                >
                  {admin.is_active ? "Active" : "Inactive"}
                </span>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setSelectedAdmin(admin)}
                  className="rounded-xl border border-[#dfe3e8] px-3 py-2 text-xs font-semibold text-[#344054] transition hover:bg-[#f7f8fa] disabled:opacity-50"
                >
                  Manage
                </button>
              </div>
            </div>
          ))}

          {admins.length === 0 && (
            <div className="p-12 text-center">
              <UserCog
                size={32}
                className="mx-auto text-[#98a2b3]"
              />

              <p className="mt-3 font-semibold text-[#344054]">
                No administrators found
              </p>
            </div>
          )}
        </div>
      </section>

      {showAdd && (
        <AddAdministratorModal
          onClose={() => setShowAdd(false)}
          onCreated={() => {
            setShowAdd(false);
            setMessage("Administrator invitation sent successfully.");
            router.refresh();
          }}
        />
      )}

      {selectedAdmin && (
        <Modal onClose={() => setSelectedAdmin(null)}>
          <div className="space-y-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#667085]">
                Access control
              </p>

              <h3 className="mt-1 text-xl font-bold text-[#111827]">
                {selectedAdmin.full_name || selectedAdmin.email}
              </h3>

              <p className="mt-1 text-sm text-[#667085]">
                {selectedAdmin.email}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  updateAdmin(selectedAdmin, {
                    role:
                      selectedAdmin.role === "admin"
                        ? "super_admin"
                        : "admin",
                  })
                }
                className="rounded-2xl border border-[#dfe3e8] p-4 text-left transition hover:border-[#c8a951] hover:bg-[#faf9f4] disabled:opacity-50"
              >
                <ShieldCheck
                  size={20}
                  className="text-[#173f35]"
                />

                <p className="mt-3 text-sm font-bold text-[#111827]">
                  {selectedAdmin.role === "admin"
                    ? "Promote to Super Admin"
                    : "Return to Administrator"}
                </p>

                <p className="mt-1 text-xs leading-5 text-[#667085]">
                  Change the administrative privilege level.
                </p>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  updateAdmin(selectedAdmin, {
                    is_active: !selectedAdmin.is_active,
                  })
                }
                className="rounded-2xl border border-[#dfe3e8] p-4 text-left transition hover:bg-[#f7f8fa] disabled:opacity-50"
              >
                <CheckCircle2
                  size={20}
                  className="text-[#087443]"
                />

                <p className="mt-3 text-sm font-bold text-[#111827]">
                  {selectedAdmin.is_active
                    ? "Deactivate account"
                    : "Reactivate account"}
                </p>

                <p className="mt-1 text-xs leading-5 text-[#667085]">
                  Control whether this profile can access administration.
                </p>
              </button>
            </div>

            <div className="border-t border-[#eef0f4] pt-5">
              <button
                type="button"
                disabled={busy}
                onClick={() => removeAdmin(selectedAdmin)}
                className="w-full rounded-xl border border-red-200 px-4 py-3 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
              >
                Revoke administrator access
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

function AddAdministratorModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => void;
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setSaving(true);
    setError(null);

    try {
      const response = await fetch("/api/admin/administrators", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Unable to create administrator."
        );
      }

      onCreated();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create administrator."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal onClose={saving ? () => undefined : onClose}>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#087443]">
            Administrator onboarding
          </p>

          <h2 className="mt-2 text-2xl font-semibold text-[#111827]">
            Add administrator
          </h2>

          <p className="mt-2 text-sm leading-6 text-[#667085]">
            Create an administrator account and send an invitation
            email.
          </p>
        </div>

        <div className="space-y-4">
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-[#344054]">
              Full name
            </span>

            <input
              type="text"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="e.g. Ama Mensah"
              required
              disabled={saving}
              className="w-full rounded-xl border border-[#d0d5dd] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#173f35] focus:ring-2 focus:ring-[#173f35]/10 disabled:bg-[#f2f4f7]"
            />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-[#344054]">
              Email address
            </span>

            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="administrator@example.com"
              required
              disabled={saving}
              className="w-full rounded-xl border border-[#d0d5dd] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#173f35] focus:ring-2 focus:ring-[#173f35]/10 disabled:bg-[#f2f4f7]"
            />
          </label>
        </div>

        {error && (
          <div className="rounded-xl border border-[#fecdca] bg-[#fef3f2] px-4 py-3 text-sm text-[#b42318]">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-3 border-t border-[#eaecf0] pt-5">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-xl border border-[#d0d5dd] px-4 py-2.5 text-sm font-medium text-[#344054] transition hover:bg-[#f9fafb] disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={saving || !fullName.trim() || !email.trim()}
            className="rounded-xl bg-[#173f35] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#12332b] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Sending invitation..." : "Send invitation"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: typeof Shield;
}) {
  return (
    <div className="rounded-2xl border border-[#e7eaf0] bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-[#667085]">
          {label}
        </span>

        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#edf4f1] text-[#173f35]">
          <Icon size={17} />
        </div>
      </div>

      <p className="mt-4 text-3xl font-bold tracking-tight text-[#111827]">
        {value}
      </p>
    </div>
  );
}

function Modal({
  children,
  onClose,
}: {
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm">
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[1.75rem] bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-xl p-2 text-[#667085] transition hover:bg-[#f2f4f7]"
        >
          <X size={18} />
        </button>

        {children}
      </div>
    </div>
  );
}
