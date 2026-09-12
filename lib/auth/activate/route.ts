import { NextResponse } from "next/server";
import { createClient as createServerSupabaseClient } from "@/lib/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { getStudentAuthEmail, normalizeStudentId } from "@/lib/auth/student-email";
import { z } from "zod";

const activationSchema = z.object({
  studentId: z
    .string()
    .trim()
    .min(3, "Student ID is required")
    .max(50, "Invalid Student ID"),

  accessCode: z
    .string()
    .trim()
    .min(6, "Access code is required")
    .max(50, "Invalid access code"),

  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password is too long"),
});

export async function POST(request: Request) {
  let createdUserId: string | null = null;

  try {
    const body = await request.json();

    const parsed = activationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid activation details",
        },
        { status: 400 }
      );
    }

    const studentId = normalizeStudentId(parsed.data.studentId);
    const accessCode = parsed.data.accessCode.trim();
    const password = parsed.data.password;

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      console.error("Supabase server credentials are missing.");

      return NextResponse.json(
        { error: "Server authentication configuration is incomplete." },
        { status: 500 }
      );
    }

    /*
     * Admin client.
     *
     * This client NEVER reaches the browser.
     * It is used only to create the initial Auth account.
     */
    const admin = createAdminClient(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    /*
     * Validate the student's roster record before creating
     * an Auth account.
     */
    const { data: student, error: studentError } = await admin
      .from("students")
      .select(
        "id, student_id, student_name, level, programme, gender, eligible, access_code_used, user_id"
      )
      .eq("student_id", studentId)
      .maybeSingle();

    if (studentError) {
      console.error("Student lookup failed:", studentError);

      return NextResponse.json(
        { error: "Unable to verify student details." },
        { status: 500 }
      );
    }

    if (!student) {
      return NextResponse.json(
        { error: "Invalid student ID or access code." },
        { status: 400 }
      );
    }

    if (!student.eligible) {
      return NextResponse.json(
        { error: "This student is not eligible for activation." },
        { status: 403 }
      );
    }

    if (student.access_code_used || student.user_id) {
      return NextResponse.json(
        { error: "This student account has already been activated." },
        { status: 409 }
      );
    }

    /*
     * Verify the one-time access code.
     *
     * We deliberately do not return the stored access code.
     */
    if (
      student.access_code_used ||
      student.user_id ||
      !student.id
    ) {
      return NextResponse.json(
        { error: "This student account cannot be activated." },
        { status: 400 }
      );
    }

    const { data: credentialCheck, error: credentialError } = await admin
      .from("students")
      .select("id")
      .eq("id", student.id)
      .eq("access_code", accessCode)
      .maybeSingle();

    if (credentialError || !credentialCheck) {
      return NextResponse.json(
        { error: "Invalid student ID or access code." },
        { status: 400 }
      );
    }

    /*
     * Create the Auth identity.
     *
     * email_confirm is deliberately true because this is an
     * internal synthetic email. No email will be sent.
     */
    const authEmail = getStudentAuthEmail(studentId);

    const {
      data: createdUser,
      error: createUserError,
    } = await admin.auth.admin.createUser({
      email: authEmail,
      password,
      email_confirm: true,
      user_metadata: {
        student_id: student.student_id,
      },
    });

    if (createUserError || !createdUser.user) {
      console.error("Auth user creation failed:", createUserError);

      return NextResponse.json(
        {
          error:
            createUserError?.message ??
            "Unable to create student account.",
        },
        { status: 500 }
      );
    }

    createdUserId = createdUser.user.id;

    /*
     * Establish a normal authenticated Supabase session.
     *
     * We use a regular client here, not the service-role client.
     */
    const supabase = await createServerSupabaseClient();

    const { error: signInError } =
      await supabase.auth.signInWithPassword({
        email: authEmail,
        password,
      });

    if (signInError) {
      console.error("Initial sign-in failed:", signInError);

      await admin.auth.admin.deleteUser(createdUserId);
      createdUserId = null;

      return NextResponse.json(
        { error: "Unable to establish the student session." },
        { status: 500 }
      );
    }

    /*
     * Now that auth.uid() exists, the database's protected
     * activation function can safely perform the actual
     * student ↔ Auth linking.
     */
    const { data: activatedStudent, error: activationError } =
      await supabase.rpc("activate_student_account", {
        p_student_id: studentId,
        p_access_code: accessCode,
      });

    if (activationError || !activatedStudent?.[0]) {
      console.error("Student activation RPC failed:", activationError);

      /*
       * Remove the newly created Auth identity so a failed
       * activation does not leave an orphaned account.
       */
      if (createdUserId) {
        await admin.auth.admin.deleteUser(createdUserId);
      }

      return NextResponse.json(
        {
          error:
            "Student activation could not be completed. Please try again.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      student: {
        studentId: activatedStudent[0].student_id,
        studentName: activatedStudent[0].student_name,
        level: activatedStudent[0].level,
        programme: activatedStudent[0].programme,
      },
    });
  } catch (error) {
    console.error("Activation error:", error);

    return NextResponse.json(
      { error: "An unexpected activation error occurred." },
      { status: 500 }
    );
  }
}