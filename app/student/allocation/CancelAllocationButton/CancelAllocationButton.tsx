"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Props = {
  allocationId: string;
};

export default function CancelAllocationButton({
  allocationId,
}: Props) {
  const router = useRouter();

  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");

  function openConfirmation() {
    setError("");
    setConfirming(true);
  }

  function closeConfirmation() {
    if (cancelling) return;

    setError("");
    setConfirming(false);
  }

  async function cancelAllocation() {
    if (!allocationId) {
      setError("This allocation could not be identified.");
      return;
    }

    setCancelling(true);
    setError("");

    try {
      const supabase = createClient();

      const { error: rpcError } = await supabase.rpc(
        "cancel_allocation",
        {
          p_allocation_id: allocationId,
          p_reason: "Student requested cancellation",
        }
      );

      if (rpcError) {
        setError(
          rpcError.message ||
            "The allocation could not be cancelled."
        );
        return;
      }

      setConfirming(false);

      router.refresh();
    } catch {
      setError(
        "Unable to cancel the allocation. Please try again."
      );
    } finally {
      setCancelling(false);
    }
  }

  return (
    <>
      {/* Cancel button */}
      <button
        type="button"
        onClick={openConfirmation}
        disabled={cancelling}
        className="mt-5 inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-bold text-red-700 shadow-sm transition hover:border-red-300 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <X className="h-4 w-4" />
        Cancel allocation
      </button>

      {/* Confirmation modal */}
      {confirming && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-allocation-title"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-[2rem] border border-white/70 bg-white shadow-[0_30px_100px_rgba(15,23,42,0.28)]">
            {/* Modal header */}
            <div className="relative overflow-hidden bg-[#173f35] px-6 py-7 text-white sm:px-8">
              <div className="absolute -right-12 -top-16 h-40 w-40 rounded-full bg-red-400/10" />

              <div className="absolute -bottom-20 -left-10 h-36 w-36 rounded-full bg-white/5" />

              <button
                type="button"
                onClick={closeConfirmation}
                disabled={cancelling}
                aria-label="Close confirmation"
                className="absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-white/70 transition hover:bg-white/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="relative">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-red-500/15">
                  <ShieldAlert className="h-6 w-6 text-red-200" />
                </div>

                <p className="mt-6 text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
                  Accommodation action
                </p>

                <h3
                  id="cancel-allocation-title"
                  className="mt-2 pr-10 text-2xl font-black tracking-tight"
                >
                  Cancel your allocation?
                </h3>

                <p className="mt-2 max-w-md text-sm leading-6 text-white/65">
                  Please make sure you want to release your
                  current accommodation before continuing.
                </p>
              </div>
            </div>

            {/* Modal body */}
            <div className="p-6 sm:p-8">
              <div className="rounded-2xl border border-red-100 bg-red-50 p-5">
                <div className="flex items-start gap-4">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white">
                    <AlertTriangle className="h-5 w-5 text-red-600" />
                  </div>

                  <div>
                    <p className="text-sm font-black text-red-950">
                      Your bed will be released
                    </p>

                    <p className="mt-1 text-xs leading-5 text-red-800">
                      Cancelling this allocation will make the
                      bed available for another student. You
                      will need to select another available bed
                      if you want accommodation again.
                    </p>
                  </div>
                </div>
              </div>

              {error && (
                <div className="mt-4 flex items-start gap-3 rounded-2xl border border-red-200 bg-white p-4">
                  <X className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />

                  <p className="text-xs font-semibold leading-5 text-red-700">
                    {error}
                  </p>
                </div>
              )}

              <div className="mt-5 flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#173f35]" />

                <p className="text-xs leading-5 text-slate-500">
                  This action is processed securely by the
                  accommodation system. The server will verify
                  that this allocation belongs to your account
                  before cancelling it.
                </p>
              </div>

              <div className="mt-7 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={closeConfirmation}
                  disabled={cancelling}
                  className="rounded-xl border border-slate-200 px-4 py-3.5 text-sm font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Keep allocation
                </button>

                <button
                  type="button"
                  onClick={cancelAllocation}
                  disabled={cancelling}
                  className="flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-red-600/15 transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {cancelling ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Cancelling...
                    </>
                  ) : (
                    <>
                      Yes, cancel
                      <X className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
