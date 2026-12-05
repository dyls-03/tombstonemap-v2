import { NextResponse } from "next/server";
import { createSupabaseAuthClient } from "@/lib/supabase/auth";

export async function GET() {
  const supabase = await createSupabaseAuthClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  if (authError || !user) return NextResponse.json({ error: "Sign in to download your data." }, { status: 401, headers });
  const { data, error } = await supabase.rpc("get_my_account_export");
  if (error) return NextResponse.json({ error: "Could not export your data. Please try again." }, { status: 503, headers });
  return NextResponse.json(data, {
    headers: { ...headers, "Content-Disposition": "attachment; filename=\"tombstone-map-account.json\"" },
  });
}
