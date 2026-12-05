import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseAuthClient } from "@/lib/supabase/auth";
import { configuredAppOrigin, safeAuthDestination } from "@/lib/auth-validation";
import { createRecoveryGrant } from "@/lib/password-recovery";

export async function GET(request: NextRequest) {
  const origin = configuredAppOrigin(process.env.APP_URL);
  if (!origin) return new NextResponse("Account email links are not configured.", { status: 503 });
  const params = request.nextUrl.searchParams;
  const supabase = await createSupabaseAuthClient();
  const tokenHash = params.get("token_hash");
  const type = params.get("type");
  const code = params.get("code");
  let destination = safeAuthDestination(params.get("next"));
  let failed = true;
  if (tokenHash && (type === "signup" || type === "recovery" || type === "email_change")) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    failed = Boolean(error);
    if (type === "recovery") destination = "/auth/reset-password";
  } else if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    failed = Boolean(error);
    // The SDK persists the initiating PKCE flow type with its verifier cookie.
    // Query parameters alone must never mint recovery authorization.
    if ("redirectType" in data && data.redirectType === "recovery") destination = "/auth/reset-password";
  }
  if (!failed && destination === "/auth/reset-password") {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !await createRecoveryGrant(user.id)) {
      return new NextResponse("Password recovery is temporarily unavailable. Request a new reset email and try again later.", { status: 503, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
    }
  }
  const response = NextResponse.redirect(new URL(failed ? "/auth/sign-in?message=link-invalid" : destination, origin));
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
