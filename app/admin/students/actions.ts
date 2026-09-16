"use server";

import { createClient } from "@/lib/supabase/server";

type CreateStudentInput = {
  studentId: string;
  studentName: string;
  level: number;
  programme: string;
  gender: "male" | "female" | null;
  phone: string;
};

type CreateStudentResult = {
  success: boolean;
  student_uuid?: string;
  student_id?: string;
  student_name?: string;
  level?: number;
  programme?: string;
  gender?: "male" | "female" | null;
  phone?: string | null;
  access_code?: string;
  error?: string;
};

export async function createStudent(
  input: CreateStudentInput
): Promise<CreateStudentResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Authentication required.",
    };
  }

  const { data, error } = await supabase.rpc(
    "admin_create_student",
    {
      p_student_id: input.studentId,
      p_student_name: input.studentName,
      p_level: input.level,
      p_programme: input.programme,
      p_gender: input.gender,
      p_phone: input.phone || null,
    }
  );

  if (error) {
    return {
      success: false,
      error: error.message,
    };
  }

  if (!data || data.success !== true) {
    return {
      success: false,
      error: "Student could not be created.",
    };
  }

  return data as CreateStudentResult;
}