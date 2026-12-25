import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { googleOrigin, googleRedirectUri, isGoogleConfigured } from "@/lib/auth/google";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const origin = googleOrigin(request);
  if (!clientId || !isGoogleConfigured()) {
    return NextResponse.redirect(new URL("/login?error=google_not_configured", origin));
  }
  const state = randomBytes(24).toString("hex");
  const nextParam = request.nextUrl.searchParams.get("next") || "/";
  const safeNext = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", googleRedirectUri(request));
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("prompt", "select_account");

  const res = NextResponse.redirect(authUrl);
  res.cookies.set("teras_oauth_state", `${state}|${safeNext}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });
  return res;
}
