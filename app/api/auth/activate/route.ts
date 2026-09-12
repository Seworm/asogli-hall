import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  getStudentAuthEmail,
  normalizeStudentId,
} from "@/lib/auth/student-email";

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

  phone: z
  .string()
  .trim()
  .min(10, "Enter a valid phone number")
  .max(16, "Invalid phone number")
  .regex(/^\+?[0-9]{10,15}$/, "Enter a valid phone number"),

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
          error:
            parsed.error.issues[0]?.message ??
            "Invalid activation details.",
        },
        { status: 400 }
      );
    }

    const studentId = normalizeStudentId(parsed.data.studentId);
    const accessCode = parsed.data.accessCode.trim();
const phone = parsed.data.phone.trim();
const password = parsed.data.password;

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      console.error("Missing Supabase server credentials.");

      return NextResponse.json(
        { error: "Server authentication configuration is incomplete." },
        { status: 500 }
      );
    }

    /*
     * PRIVILEGED ADMIN CLIENT
     *
     * This exists only on the server.
     * It must never be imported into client components.
     */
    const admin = createClient(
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
     * Verify the student against the authoritative roster.
     *
     * We deliberately do not expose the access code.
     */
    const { data: student, error: studentError } = await admin
      .from("students")
      .select(
        `
          id,
          student_id,
          student_name,
          level,
          programme,
          gender,
          eligible,
          access_code,
          access_code_used,
          user_id
        `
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
     * Validate the one-time access code.
     */
    if (
      student.access_code.trim().toUpperCase() !==
      accessCode.toUpperCase()
    ) {
      return NextResponse.json(
        { error: "Invalid student ID or access code." },
        { status: 400 }
      );
    }

    /*
     * Deterministic internal Auth identity.
     *
     * The student continues to use Student ID in the UI.
     */
    const authEmail = getStudentAuthEmail(studentId);

    /*
     * Create the Supabase Auth account.
     *
     * email_confirm is true because this synthetic email
     * does not need an actual email confirmation.
     */
    const { data: authData, error: createUserError } =
      await admin.auth.admin.createUser({
        email: authEmail,
        password,
        email_confirm: true,
        user_metadata: {
          student_id: student.student_id,
        },
      });

    if (createUserError || !authData.user) {
      console.error(
        "Auth user creation failed:",
        createUserError
      );

      return NextResponse.json(
        {
          error:
            createUserError?.message ??
            "Unable to create student account.",
        },
        { status: 500 }
      );
    }

    createdUserId = authData.user.id;

    /*
     * We now need a normal authenticated client.
     *
     * IMPORTANT:
     * We cannot simply use the service-role client for the RPC,
     * because activate_student_account() intentionally requires
     * auth.uid().
     *
     * Instead, sign the newly created user in using a normal
     * Supabase client.
     */
    const authClient = createClient(
      supabaseUrl,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    const {
      data: sessionData,
      error: signInError,
    } = await authClient.auth.signInWithPassword({
      email: authEmail,
      password,
    });

    if (signInError || !sessionData.session) {
      console.error(
        "Initial authentication failed:",
        signInError
      );

      await admin.auth.admin.deleteUser(createdUserId);
      createdUserId = null;

      return NextResponse.json(
        { error: "Unable to establish the student session." },
        { status: 500 }
      );
    }

    /*
     * Use the authenticated user's access token to create
     * a user-scoped Supabase client.
     */
    const userClient = createClient(
      supabaseUrl,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        global: {
          headers: {
            Authorization: `Bearer ${sessionData.session.access_token}`,
          },
        },
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    /*
     * Now auth.uid() exists.
     *
     * The protected database function performs the actual
     * student ↔ Auth account linking and consumes the code.
     */
    const {
  data: activatedStudent,
  error: activationError,
} = await userClient.rpc("activate_student_account", {
  p_student_id: studentId,
  p_access_code: accessCode,
  p_phone: phone,
});

    if (activationError || !activatedStudent?.[0]) {
      console.error(
        "Student activation RPC failed:",
        activationError
      );

      /*
       * Roll back the Auth account if database activation fails.
       */
      if (createdUserId) {
        await admin.auth.admin.deleteUser(createdUserId);
        createdUserId = null;
      }

      return NextResponse.json(
        {
          error:
            "Student activation could not be completed. Please try again.",
        },
        { status: 500 }
      );
    }

    /*
     * Return the session to the browser.
     *
     * The browser will use these credentials to establish its
     * normal Supabase Auth session.
     */
    return NextResponse.json({
      success: true,

      session: {
        access_token: sessionData.session.access_token,
        refresh_token: sessionData.session.refresh_token,
        expires_at: sessionData.session.expires_at,
        expires_in: sessionData.session.expires_in,
        token_type: sessionData.session.token_type,
      },

      student: {
        studentId: activatedStudent[0].student_id,
        studentName: activatedStudent[0].student_name,
        level: activatedStudent[0].level,
        programme: activatedStudent[0].programme,
      },
    });
  } catch (error) {
    console.error("Activation error:", error);

    /*
     * Best-effort cleanup if an unexpected error occurs after
     * Auth account creation.
     */
    if (createdUserId) {
      try {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const serviceRoleKey =
          process.env.SUPABASE_SERVICE_ROLE_KEY;

        if (supabaseUrl && serviceRoleKey) {
          const admin = createClient(
            supabaseUrl,
            serviceRoleKey,
            {
              auth: {
                autoRefreshToken: false,
                persistSession: false,
              },
            }
          );

          await admin.auth.admin.deleteUser(createdUserId);
        }
      } catch (cleanupError) {
        console.error(
          "Auth cleanup failed:",
          cleanupError
        );
      }
    }

    return NextResponse.json(
      { error: "An unexpected activation error occurred." },
      { status: 500 }
    );
  }
}