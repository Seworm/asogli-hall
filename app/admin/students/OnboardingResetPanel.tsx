"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Copy,
  Download,
  Loader2,
  RotateCcw,
  ShieldAlert,
  X,
} from "lucide-react";

const CONFIRM_PHRASE = "RESET ONBOARDING";

type Preview = {
  total_students: number;
  activated_students: number;
  inactive_but_linked: number;
  gender_set_students: number;
  gender_reset_students: number;
  gender_skipped_allocated: number;
  auth_users_to_delete: number;
};

type IssuedCode = {
  student_id: string;
  student_name: string;
  access_code: string;
};

type ResetResult = {
  studentsReset: number;
  codesIssued: number;
  genderReset: number;
  genderSkipped: number;
  authUsersDeleted: number;
  authUserFailures: { id: string; reason: string }[];
  accessCodes: IssuedCode[];
};

export default function OnboardingResetPanel() {
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [regenerateCodes, setRegenerateCodes] = useState(true);
  const [confirmation, setConfirmation] = useState("");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ResetResult | null>(null);
  const [copied, setCopied] = useState(false);

  const loadPreview = useCallback(async () => {
    setLoadingPreview(true);
    setError("");

    try {
      const response = await fetch("/api/admin/reset-onboarding");
      const payload = await response.json();

      if (!response.ok) {
        setError(payload.error ?? "Unable to load reset preview");
        return;
      }

      setPreview(payload.preview);
    } catch {
      setError("Unable to reach the server");
    } finally {
      setLoadingPreview(false);
    }
  }, []);

  async function openPanel() {
    setOpen(true);
    setLoadingPreview(true);
    setError("");

    try {
      const response = await fetch("/api/admin/reset-onboarding");
      const payload = await response.json();

      if (!response.ok) {
        setError(payload.error ?? "Unable to load reset preview");
        return;
      }

      setPreview(payload.preview);
    } catch {
      setError("Unable to reach the server");
    } finally {
      setLoadingPreview(false);
    }
  }

  function close() {
    setOpen(false);
    setConfirmation("");
    setError("");
    setResult(null);
    setCopied(false);
  }

  async function runReset() {
    setRunning(true);
    setError("");

    try {
      const response = await fetch("/api/admin/reset-onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ regenerateCodes, confirm: confirmation }),
      });

      const payload = await response.json();

      if (!response.ok) {
        setError(payload.error ?? "Reset failed");
        return;
      }

      setResult(payload as ResetResult);
      setConfirmation("");
      router.refresh();
      loadPreview();
    } catch {
      setError("Unable to reach the server");
    } finally {
      setRunning(false);
    }
  }

  function copyCodes() {
    if (!result) return;

    const text = result.accessCodes
      .map(
        (row) =>
          `${row.student_id}\t${row.student_name}\t${row.access_code}`,
      )
      .join("\n");

    navigator.clipboard
      .writeText(`Student ID\tName\tAccess code\n${text}`)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => setError("Clipboard is unavailable"));
  }

  function downloadCodes() {
    if (!result) return;

    const header = "Student ID,Name,Access code";
    const rows = result.accessCodes.map((row) =>
      [row.student_id, `"${row.student_name}"`, row.access_code].join(","),
    );

    const blob = new Blob([[header, ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "asogli-access-codes.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <button
        type="button"
        onClick={openPanel}
        className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-800 transition hover:border-amber-400 hover:bg-amber-100"
      >
        <RotateCcw className="h-4 w-4" />
        Reset onboarding
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="my-8 w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5">
              <div className="flex items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-amber-50 text-amber-600">
                  <RotateCcw className="h-5 w-5" />
                </div>

                <div>
                  <h2 className="text-base font-bold text-slate-950">
                    Reset student onboarding
                  </h2>

                  <p className="mt-0.5 text-xs text-slate-500">
                    Reissue access codes and clear recorded gender
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={close}
                disabled={running}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto px-6 py-5">
              {result ? (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                    <p className="text-sm font-bold text-emerald-900">
                      Reset complete
                    </p>

                    <dl className="mt-3 grid gap-2 sm:grid-cols-2">
                      <ResultItem label="Students reset" value={result.studentsReset} />
                      <ResultItem label="Codes issued" value={result.codesIssued} />
                      <ResultItem label="Gender cleared" value={result.genderReset} />
                      <ResultItem
                        label="Gender skipped (allocated)"
                        value={result.genderSkipped}
                      />
                      <ResultItem
                        label="Auth users removed"
                        value={result.authUsersDeleted}
                      />
                    </dl>
                  </div>

                  {result.genderSkipped > 0 && (
                    <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                      <p>
                        {result.genderSkipped} student(s) hold an active
                        allocation, so their gender was left untouched. Clear
                        or transfer those allocations to include them.
                      </p>
                    </div>
                  )}

                  {result.authUserFailures.length > 0 && (
                    <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                      <p className="font-semibold">
                        {result.authUserFailures.length} auth account(s)
                        could not be removed
                      </p>

                      <p className="mt-1 text-xs">
                        Those students will fail re-activation with
                        &ldquo;email already registered&rdquo; until the
                        account is deleted.
                      </p>
                    </div>
                  )}

                  {result.accessCodes.length > 0 && (
                    <div className="rounded-2xl border border-slate-200">
                      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                          Reissued access codes
                        </p>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={copyCodes}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            {copied ? "Copied" : "Copy"}
                          </button>

                          <button
                            type="button"
                            onClick={downloadCodes}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                          >
                            <Download className="h-3.5 w-3.5" />
                            CSV
                          </button>
                        </div>
                      </div>

                      <div className="max-h-64 overflow-y-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="sticky top-0 bg-slate-50 text-[10px] uppercase tracking-wide text-slate-400">
                            <tr>
                              <th className="px-4 py-2 font-bold">ID</th>
                              <th className="px-4 py-2 font-bold">Name</th>
                              <th className="px-4 py-2 font-bold">Code</th>
                            </tr>
                          </thead>

                          <tbody className="divide-y divide-slate-100">
                            {result.accessCodes.map((row) => (
                              <tr key={row.student_id}>
                                <td className="px-4 py-2 font-mono text-slate-500">
                                  {row.student_id}
                                </td>

                                <td className="px-4 py-2 text-slate-700">
                                  {row.student_name}
                                </td>

                                <td className="px-4 py-2 font-mono font-bold text-slate-900">
                                  {row.access_code}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  <p className="text-xs text-slate-400">
                    Codes are shown once. Download them before closing.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />

                    <div>
                      <p className="font-semibold">
                        This affects every student record
                      </p>

                      <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5">
                        <li>Every activated student is signed out and unlinked.</li>
                        <li>
                          Their portal accounts are deleted so they can
                          activate again.
                        </li>
                        <li>Allocations are left untouched.</li>
                        <li>
                          Gender is cleared for everyone except students
                          holding an active allocation.
                        </li>
                      </ul>
                    </div>
                  </div>

                  {loadingPreview ? (
                    <div className="flex items-center justify-center gap-2 rounded-2xl bg-slate-50 py-8 text-sm text-slate-500">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading impact...
                    </div>
                  ) : preview ? (
                    <dl className="grid gap-2 sm:grid-cols-2">
                      <PreviewItem
                        label="Total students"
                        value={preview.total_students}
                      />
                      <PreviewItem
                        label="Activated accounts"
                        value={preview.activated_students}
                        tone="amber"
                      />
                      <PreviewItem
                        label="Auth users to delete"
                        value={preview.auth_users_to_delete}
                        tone="amber"
                      />
                      <PreviewItem
                        label="Gender to clear"
                        value={preview.gender_reset_students}
                        tone="amber"
                      />
                      <PreviewItem
                        label="Gender kept (allocated)"
                        value={preview.gender_skipped_allocated}
                      />
                    </dl>
                  ) : null}

                  <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 p-4">
                    <input
                      type="checkbox"
                      checked={regenerateCodes}
                      onChange={(event) =>
                        setRegenerateCodes(event.target.checked)
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-300"
                    />

                    <span>
                      <span className="block text-sm font-semibold text-slate-900">
                        Issue new access codes
                      </span>

                      <span className="mt-0.5 block text-xs leading-5 text-slate-500">
                        Recommended. Codes already circulated with the
                        previous roster are not returned to service.
                      </span>
                    </span>
                  </label>

                  <div>
                    <label
                      htmlFor="reset-confirmation"
                      className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500"
                    >
                      Type {CONFIRM_PHRASE} to continue
                    </label>

                    <input
                      id="reset-confirmation"
                      value={confirmation}
                      onChange={(event) =>
                        setConfirmation(event.target.value)
                      }
                      placeholder={CONFIRM_PHRASE}
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 font-mono text-sm text-slate-900 outline-none placeholder:text-slate-300 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                    />
                  </div>
                </div>
              )}

              {error && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}
            </div>

            <div className="flex gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4">
              <button
                type="button"
                onClick={close}
                disabled={running}
                className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                {result ? "Close" : "Cancel"}
              </button>

              {!result && (
                <button
                  type="button"
                  onClick={runReset}
                  disabled={
                    running ||
                    confirmation !== CONFIRM_PHRASE ||
                    loadingPreview
                  }
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {running ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RotateCcw className="h-4 w-4" />
                  )}
                  {running ? "Resetting..." : "Run reset"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function PreviewItem({
  label,
  value,
  tone = "slate",
}: {
  label: string;
  value: number;
  tone?: "slate" | "amber";
}) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5">
      <span className="text-xs text-slate-500">{label}</span>

      <span
        className={[
          "text-sm font-bold",
          tone === "amber" && value > 0
            ? "text-amber-700"
            : "text-slate-900",
        ].join(" ")}
      >
        {value}
      </span>
    </div>
  );
}

function ResultItem({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-white/60 px-3 py-2">
      <dt className="text-xs text-emerald-800">{label}</dt>

      <dd className="text-sm font-bold text-emerald-900">{value}</dd>
    </div>
  );
}
