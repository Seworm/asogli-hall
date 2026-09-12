"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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

  async function cancelAllocation() {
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
        setError(rpcError.message);
        return;
      }

      router.refresh();
    } catch {
      setError("Unable to cancel the allocation.");
    } finally {
      setCancelling(false);
      setConfirming(false);
    }
  }

  if (confirming) {
    return (
      <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4">
        <p className="text-sm font-semibold text-red-900">
          Cancel this allocation?
        </p>

        <p className="mt-1 text-sm text-red-700">
          Your bed will become available again and you will need
          to select another bed.
        </p>

        {error && (
          <p className="mt-3 text-sm font-medium text-red-700">
            {error}
          </p>
        )}

        <div className="mt-4 flex gap-3">
          <button
            type="button"
            onClick={cancelAllocation}
            disabled={cancelling}
            className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {cancelling ? "Cancelling..." : "Yes, cancel"}
          </button>

          <button
            type="button"
            onClick={() => {
              setConfirming(false);
              setError("");
            }}
            disabled={cancelling}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Keep allocation
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      className="mt-5 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50"
    >
      Cancel allocation
    </button>
  );
}