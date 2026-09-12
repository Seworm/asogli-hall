"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

type Gender = "male" | "female";

interface GenderControlProps {
  studentId: string;
  currentGender: Gender | null;
  locked: boolean;
}

export default function GenderControl({
  studentId,
  currentGender,
  locked,
}: GenderControlProps) {
  const router = useRouter();
  const supabase = createClient();

  const [gender, setGender] = useState<Gender | null>(currentGender);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function saveGender() {
    if (!gender) {
      setError("Select a gender before saving.");
      return;
    }

    setSaving(true);
    setMessage("");
    setError("");

    const { error: rpcError } = await supabase.rpc(
      "set_student_gender",
      {
        p_student_id: studentId,
        p_gender: gender,
      }
    );

    if (rpcError) {
      setError(rpcError.message);
      setSaving(false);
      return;
    }

    setMessage("Gender updated successfully.");
    setSaving(false);

    router.refresh();
  }

  if (locked) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
        <h3 className="font-bold text-slate-900">
          Gender
        </h3>

        <p className="mt-2 text-sm text-slate-600">
          {currentGender === "male"
            ? "Male"
            : currentGender === "female"
            ? "Female"
            : "Not recorded"}
        </p>

        <p className="mt-3 text-xs text-slate-500">
          Gender is locked because this student has an active
          bed allocation.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border bg-white p-6">
      <div>
        <h3 className="font-bold">
          Gender Management
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          Set or correct the student&apos;s gender before
          allocation.
        </p>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => setGender("male")}
          className={`rounded-lg border px-4 py-3 text-sm font-semibold transition ${
            gender === "male"
              ? "border-slate-900 bg-slate-900 text-white"
              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          Male
        </button>

        <button
          type="button"
          disabled={saving}
          onClick={() => setGender("female")}
          className={`rounded-lg border px-4 py-3 text-sm font-semibold transition ${
            gender === "female"
              ? "border-slate-900 bg-slate-900 text-white"
              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          Female
        </button>
      </div>

      <button
        type="button"
        disabled={saving || !gender}
        onClick={saveGender}
        className="mt-5 rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        {saving ? "Saving..." : "Save gender"}
      </button>

      {message && (
        <p className="mt-3 text-sm font-medium text-green-700">
          {message}
        </p>
      )}

      {error && (
        <p className="mt-3 text-sm font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}