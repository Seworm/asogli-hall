import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();

  await supabase.auth.signOut();

  /*
   * 303 See Other, not the 307 that NextResponse.redirect defaults to.
   *
   * This route is reached by a plain HTML form POST. A 307 preserves the
   * request method, so the browser would re-POST to /login, which only
   * accepts GET and answers 405. 303 forces the follow-up to be a GET.
   */
  return NextResponse.redirect(new URL("/login", request.url), 303);
}
