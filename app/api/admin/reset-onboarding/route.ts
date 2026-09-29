import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { z } from "zod";

const requestSchema = z.object({
  regenerateCodes: z.boolean().default(true),
  confirm: z.literal("RESET ONBOARDING"),
});

type PreviewRow = {
  total_students: number;
  activated_students: number;
  inactive_but_linked: number;
  gender_set_students: number;
  gender_reset_students: number;
  gender_skipped_allocated: number;
  auth_users_to_delete: number;
};

type ResetRow = {
  student_uuid: string;
  student_number: string;
  student_name: string;
  former_user_id: string | null;
  new_access_code: string | null;
  gender_reset: boolean;
  gender_skipped: boolean;
};

function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    return null;
  }

  return createAdminClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/** GET: report what a reset would change. */
export async function GET() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401 },
    );
  }

  const { data, error } = await supabase.rpc(
    "admin_reset_student_onboarding_preview",
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const preview = (data ?? []) as PreviewRow[];

  return NextResponse.json({ preview: preview[0] ?? null });
}

/** POST: perform the reset, then delete the orphaned auth users. */
export async function POST(request: Request) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401 },
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 },
    );
  }

  const parsed = requestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          "Invalid request. The confirmation phrase does not match.",
      },
      { status: 400 },
    );
  }

  const admin = getServiceClient();

  if (!admin) {
    return NextResponse.json(
      { error: "Server credentials are not configured" },
      { status: 500 },
    );
  }

  /*
   * The RPC re-checks is_admin() server side, so this is a
   * convenience check for a clearer error message only.
   */
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (
    !profile ||
    (profile.role !== "admin" && profile.role !== "super_admin")
  ) {
    return NextResponse.json(
      { error: "Administrator access required" },
      { status: 403 },
    );
  }

  /*
   * The RPC must run as the acting admin so audit_logs.actor_id
   * and is_admin() resolve correctly.
   */
  const { data, error } = await supabase.rpc(
    "admin_reset_student_onboarding",
    { p_regenerate_codes: parsed.data.regenerateCodes },
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const rows = (data ?? []) as ResetRow[];

  /*
   * Removing the auth.users row is what actually frees the
   * synthetic email for re-activation. profiles cascades, and
   * students.user_id was already nulled by the RPC.
   */
  const formerUserIds = [
    ...new Set(
      rows
        .map((row) => row.former_user_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];

  const deletedAuthUsers: string[] = [];
  const failedAuthDeletions: { id: string; reason: string }[] = [];

  for (const authUserId of formerUserIds) {
    const { error: deleteError } =
      await admin.auth.admin.deleteUser(authUserId);

    if (deleteError) {
      failedAuthDeletions.push({
        id: authUserId,
        reason: deleteError.message,
      });
    } else {
      deletedAuthUsers.push(authUserId);
    }
  }

  const issuedCodes = rows
    .filter((row) => row.new_access_code)
    .map((row) => ({
      student_id: row.student_number,
      student_name: row.student_name,
      access_code: row.new_access_code,
    }));

  return NextResponse.json({
    success: true,
    studentsReset: rows.length,
    codesIssued: issuedCodes.length,
    genderReset: rows.filter((row) => row.gender_reset).length,
    genderSkipped: rows.filter((row) => row.gender_skipped).length,
    authUsersDeleted: deletedAuthUsers.length,
    authUserFailures: failedAuthDeletions,
    /*
     * Access codes are returned once, for redistribution.
     * They are never persisted in the response log.
     */
    accessCodes: issuedCodes,
  });
}
