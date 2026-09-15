import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const schema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const { data: actor, error: actorError } = await supabase
      .from("profiles")
      .select("id, role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (
      actorError ||
      !actor ||
      actor.role !== "super_admin" ||
      !actor.is_active
    ) {
      return NextResponse.json(
        { error: "Super administrator access required." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = schema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Enter a valid name and email address." },
        { status: 400 }
      );
    }

    const { fullName, email } = parsed.data;

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      console.error("Missing Supabase server configuration.");
      return NextResponse.json(
        { error: "Server configuration error." },
        { status: 500 }
      );
    }

    const admin = createSupabaseAdmin(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // Prevent duplicate Auth accounts.
    const { data: usersData, error: usersError } =
      await admin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });

    if (usersError) {
      console.error(usersError);
      return NextResponse.json(
        { error: "Unable to verify existing accounts." },
        { status: 500 }
      );
    }

    const existingAuthUser = usersData.users.find(
      (candidate) => candidate.email?.toLowerCase() === email
    );

    if (existingAuthUser) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    // Create the Auth account and send an invitation.
    const { data: invited, error: inviteError } =
      await admin.auth.admin.inviteUserByEmail(email, {
        data: {
          full_name: fullName,
          role: "admin",
        },
      });

    if (inviteError || !invited.user) {
      console.error(inviteError);
      return NextResponse.json(
        { error: inviteError?.message || "Unable to create invitation." },
        { status: 500 }
      );
    }

    const newUser = invited.user;

    // Create the application's profile explicitly.
    const { error: profileError } = await admin
      .from("profiles")
      .insert({
        id: newUser.id,
        full_name: fullName,
        role: "admin",
        is_active: true,
      });

    if (profileError) {
      console.error(profileError);

      // Roll back the Auth account if profile creation fails.
      await admin.auth.admin.deleteUser(newUser.id);

      return NextResponse.json(
        { error: "Administrator profile could not be created." },
        { status: 500 }
      );
    }

    // Write the audit entry directly so the real actor is preserved.
    const { error: auditError } = await admin.from("audit_logs").insert({
      actor_id: user.id,
      action: "administrator_created",
      entity_type: "profile",
      entity_id: newUser.id,
      metadata: {
        old_data: null,
        new_data: {
          full_name: fullName,
          email,
          role: "admin",
          is_active: true,
        },
      },
    });

    if (auditError) {
      console.error("Administrator created but audit failed:", auditError);
    }

    return NextResponse.json({
      success: true,
      administrator: {
        id: newUser.id,
        fullName,
        email,
        role: "admin",
      },
    });
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      { error: "Unable to create administrator." },
      { status: 500 }
    );
  }
}