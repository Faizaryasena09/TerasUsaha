import { NextResponse, type NextRequest } from "next/server";
import { googleOrigin, googleRedirectUri } from "@/lib/auth/google";
import { establishSession } from "@/lib/auth/session";
import { loginWithGoogle } from "@/services/auth.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const origin = googleOrigin(request);
  const redirectUri = googleRedirectUri(request);
  const fail = (reason: string) => NextResponse.redirect(new URL(`/login?error=${reason}`, origin));

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return fail("google_not_configured");

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const cookie = request.cookies.get("teras_oauth_state")?.value;
  if (!code || !state || !cookie) return fail("google_state_invalid");
  const [expectedState, nextRaw] = cookie.split("|");
  if (!expectedState || expectedState !== state) return fail("google_state_invalid");
  const next = nextRaw && nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "/";

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!tokenRes.ok) return fail("google_token_failed");
    const token = (await tokenRes.json()) as { access_token?: string };
    if (!token.access_token) return fail("google_token_failed");

    const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${token.access_token}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!infoRes.ok) return fail("google_profile_failed");
    const info = (await infoRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };
    if (!info.sub || !info.email || info.email_verified === false) return fail("google_email_unverified");

    const result = loginWithGoogle({
      googleId: info.sub,
      email: info.email,
      name: info.name || info.email.split("@")[0],
      avatarUrl: info.picture ?? null,
    });
    await establishSession(result.user.id);

    const target = result.needsOnboarding ? "/onboarding" : next;
    const res = NextResponse.redirect(new URL(target, origin));
    res.cookies.set("teras_oauth_state", "", { path: "/", maxAge: 0 });
    return res;
  } catch (error) {
    console.error("[TerasUsaha] Google OAuth error:", error);
    return fail("google_failed");
  }
}
