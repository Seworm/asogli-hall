"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Gender = "male" | "female";

interface GenderSelectorProps {
  studentId: string;
  currentGender: Gender | null;
  locked: boolean;
}

export default function GenderSelector({
  studentId,
  currentGender,
  locked,
}: GenderSelectorProps) {
  const supabase = createClient();

  const [gender, setGender] = useState<Gender | null>(currentGender);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    if (!gender) {
      setError("Please select your gender.");
      return;
    }

    setSaving(true);
    setMessage(null);
    setError(null);

    const { error: rpcError } = await supabase.rpc("set_student_gender", {
      p_student_id: studentId,
      p_gender: gender,
    });

    if (rpcError) {
      setError(rpcError.message);
      setSaving(false);
      return;
    }

    setMessage("Gender updated successfully.");
    setSaving(false);

    window.location.reload();
  }

  if (locked) {
    return (
      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-sm font-semibold text-slate-950">
          Gender is locked
        </p>
        <p className="mt-1 text-sm text-slate-600">
          Your gender cannot be changed while you have an active room
          allocation.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-5">
      <div>
        <p className="text-sm font-semibold text-slate-950">
          Gender verification
        </p>

        <p className="mt-1 text-sm leading-6 text-slate-600">
          Your gender is required before you can select a bed. This determines
          which rooms are available to you.
        </p>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setGender("male")}
          disabled={saving}
          className={`rounded-xl border px-4 py-3 text-left text-sm font-semibold transition ${
            gender === "male"
              ? "border-slate-950 bg-slate-950 text-white"
              : "border-slate-300 bg-white text-slate-700 hover:border-slate-500"
          }`}
        >
          Male
        </button>

        <button
          type="button"
          onClick={() => setGender("female")}
          disabled={saving}
          className={`rounded-xl border px-4 py-3 text-left text-sm font-semibold transition ${
            gender === "female"
              ? "border-slate-950 bg-slate-950 text-white"
              : "border-slate-300 bg-white text-slate-700 hover:border-slate-500"
          }`}
        >
          Female
        </button>
      </div>

      <button
        type="button"
        onClick={handleSave}
        disabled={!gender || saving}
        className="mt-4 inline-flex items-center rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {saving ? "Saving..." : "Save gender"}
      </button>

      {message && (
        <p className="mt-3 text-sm font-medium text-green-700">{message}</p>
      )}

      {error && (
        <p className="mt-3 text-sm font-medium text-red-700">{error}</p>
      )}
    </div>
  );
}