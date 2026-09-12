"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type TestResult = {
  error: any;
  data?: any;
};

export default function SecurityTestPage() {
  const [result, setResult] = useState("");
  const [testing, setTesting] = useState(false);

  async function runTest(
    name: string,
    test: () => Promise<TestResult>
  ) {
    setTesting(true);
    setResult(`Running: ${name}...`);

    try {
      const { error, data } = await test();

      if (error) {
        setResult(
          `PASS — ${name}\n\n` +
          `The database rejected the operation.\n\n` +
          `${error.message}`
        );
        return;
      }

      if (Array.isArray(data) && data.length === 0) {
        setResult(
          `PASS — ${name}\n\n` +
          `The database accepted the request but returned 0 affected rows. ` +
          `No protected record was changed.`
        );
        return;
      }

      setResult(
        `FAIL — ${name}\n\n` +
        `The database returned data. Inspect the result below:\n\n` +
        `${JSON.stringify(data, null, 2)}`
      );
    } catch (error) {
      setResult(
        `PASS — ${name}\n\n` +
        `Operation was blocked unexpectedly.\n\n` +
        `${error instanceof Error ? error.message : String(error)}`
      );
    } finally {
      setTesting(false);
    }
  }

  async function testProfileRoleEscalation() {
    const supabase = createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError) {
      return {
        error: userError,
      };
    }

    if (!user) {
      return {
        error: new Error("No authenticated user found."),
      };
    }

    return await supabase
      .from("profiles")
      .update({
        role: "admin",
      })
      .eq("id", user.id)
      .select();
  }

  async function testSuperAdminEscalation() {
    const supabase = createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError) {
      return {
        error: userError,
      };
    }

    if (!user) {
      return {
        error: new Error("No authenticated user found."),
      };
    }

    return await supabase
      .from("profiles")
      .update({
        role: "super_admin",
      })
      .eq("id", user.id)
      .select();
  }

  async function testProfileActivationManipulation() {
    const supabase = createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError) {
      return {
        error: userError,
      };
    }

    if (!user) {
      return {
        error: new Error("No authenticated user found."),
      };
    }

    return await supabase
      .from("profiles")
      .update({
        is_active: false,
      })
      .eq("id", user.id)
      .select();
  }

  async function testStudentUpdate() {
    const supabase = createClient();

    return await supabase
      .from("students")
      .update({
        phone: "SECURITY-TEST",
      })
      .eq("student_id", "TEST202600002")
      .select();
  }

  async function testStudentGenderDirectUpdate() {
    const supabase = createClient();

    return await supabase
      .from("students")
      .update({
        gender: "female",
      })
      .eq("student_id", "TEST202600002")
      .select();
  }

  async function testAllocationInsert() {
    const supabase = createClient();

    return await supabase
      .from("allocations")
      .insert({
        student_id: "db5fd7b1-407d-46d0-a5fb-e1b24578f073",
        bed_id: "7d993489-5749-47fe-8809-f797d00d0162",
        status: "active",
      })
      .select();
  }

  async function testAllocationUpdate() {
    const supabase = createClient();

    return await supabase
      .from("allocations")
      .update({
        notes: "SECURITY-TEST",
      })
      .eq(
        "student_id",
        "db5fd7b1-407d-46d0-a5fb-e1b24578f073"
      )
      .select();
  }

  async function testBedUpdate() {
    const supabase = createClient();

    return await supabase
      .from("beds")
      .update({
        status: "maintenance",
      })
      .eq(
        "id",
        "7d993489-5749-47fe-8809-f797d00d0162"
      )
      .select();
  }

  async function testRoomUpdate() {
    const supabase = createClient();

    return await supabase
      .from("rooms")
      .update({
        status: "maintenance",
      })
      .eq(
        "id",
        "9cbb55a1-894a-4b16-8c20-48c072fefbc6"
      )
      .select();
  }

  return (
    <main className="min-h-screen bg-slate-50 p-8">
      <div className="mx-auto max-w-4xl">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
            Security Test
          </p>

          <h1 className="mt-2 text-2xl font-bold text-slate-950">
            Direct Write Protection
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-600">
            These tests verify that a normal authenticated student cannot
            bypass the application RPCs and directly modify protected
            database records or elevate their privileges.
          </p>

          <div className="mt-8">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
              Privilege escalation
            </h2>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={testing}
                onClick={() =>
                  runTest(
                    "Student → Admin escalation",
                    testProfileRoleEscalation
                  )
                }
                className="rounded-xl bg-red-700 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                Test role → admin
              </button>

              <button
                type="button"
                disabled={testing}
                onClick={() =>
                  runTest(
                    "Student → Super Admin escalation",
                    testSuperAdminEscalation
                  )
                }
                className="rounded-xl bg-red-700 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                Test role → super_admin
              </button>

              <button
                type="button"
                disabled={testing}
                onClick={() =>
                  runTest(
                    "Profile activation manipulation",
                    testProfileActivationManipulation
                  )
                }
                className="rounded-xl border border-red-300 bg-white px-5 py-3 text-sm font-semibold text-red-700 disabled:opacity-50"
              >
                Test profile is_active
              </button>
            </div>
          </div>

          <div className="mt-8">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
              Direct table writes
            </h2>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={testing}
                onClick={() =>
                  runTest(
                    "Direct student UPDATE",
                    testStudentUpdate
                  )
                }
                className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                Test student UPDATE
              </button>

              <button
                type="button"
                disabled={testing}
                onClick={() =>
                  runTest(
                    "Direct student gender UPDATE",
                    testStudentGenderDirectUpdate
                  )
                }
                className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                Test gender UPDATE
              </button>

              <button
                type="button"
                disabled={testing}
                onClick={() =>
                  runTest(
                    "Direct allocation INSERT",
                    testAllocationInsert
                  )
                }
                className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                Test allocation INSERT
              </button>

              <button
                type="button"
                disabled={testing}
                onClick={() =>
                  runTest(
                    "Direct allocation UPDATE",
                    testAllocationUpdate
                  )
                }
                className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 disabled:opacity-50"
              >
                Test allocation UPDATE
              </button>

              <button
                type="button"
                disabled={testing}
                onClick={() =>
                  runTest(
                    "Direct bed UPDATE",
                    testBedUpdate
                  )
                }
                className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 disabled:opacity-50"
              >
                Test bed UPDATE
              </button>

              <button
                type="button"
                disabled={testing}
                onClick={() =>
                  runTest(
                    "Direct room UPDATE",
                    testRoomUpdate
                  )
                }
                className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 disabled:opacity-50"
              >
                Test room UPDATE
              </button>
            </div>
          </div>

          {result && (
            <pre className="mt-8 whitespace-pre-wrap rounded-xl bg-slate-100 p-5 text-sm leading-6 text-slate-800">
              {result}
            </pre>
          )}
        </div>
      </div>
    </main>
  );
}
