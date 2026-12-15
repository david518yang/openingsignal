import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  AUTH_CALLBACK_PATH,
  normalizeOAuthSignupUnlock,
  OAUTH_SIGNUP_UNLOCK_COOKIE,
  shouldBounceOAuthReturnToCallback,
} from "@/lib/oauth-signup-policy";

// Define public routes that don't require authentication
const publicRoutes = [
  "/",
  "/sign-in",
  "/sign-up",
  "/reset-password",
  "/move-account",
  "/migrate",
  "/auth/callback",
  "/pricing",
  "/mcp",
  "/test",
  "/success",
  "/checkout/success",
  "/checkout/activate",
];

export function middleware(req: NextRequest) {
  const pathname = req.nextUrl.pathname;

  // Recover links and redirects from older tabs after a rejected Google signup.
  if (
    pathname === "/sign-in" &&
    req.nextUrl.searchParams.get("error") === "oauth_signup_blocked" &&
    normalizeOAuthSignupUnlock(req.cookies.get(OAUTH_SIGNUP_UNLOCK_COOKIE)?.value) === "migration"
  ) {
    const url = req.nextUrl.clone();
    url.pathname = "/migrate";
    url.search = "";

    return NextResponse.redirect(url);
  }

  // Google/OAuth returns to Site URL `/` as `/?code=…`. Exchange it only
  // on /auth/callback so ProfileInitializer cannot mint a ghost profile.
  if (
    !pathname.startsWith("/api/") &&
    !pathname.startsWith("/_next/") &&
    shouldBounceOAuthReturnToCallback(pathname, req.nextUrl.searchParams)
  ) {
    const url = req.nextUrl.clone();
    url.pathname = AUTH_CALLBACK_PATH;
    const unlock = normalizeOAuthSignupUnlock(req.cookies.get(OAUTH_SIGNUP_UNLOCK_COOKIE)?.value);

    if (unlock && !url.searchParams.has("unlock")) url.searchParams.set("unlock", unlock);

    return NextResponse.redirect(url);
  }

  // Set the migration hint before client effects and share it across the
  // apex/www OAuth return. It permits signup only, never subscription access.
  if (pathname === "/migrate" || pathname === "/migrate/") {
    const response = NextResponse.next();
    response.cookies.set(OAUTH_SIGNUP_UNLOCK_COOKIE, "migration", {
      path: "/",
      maxAge: 3600,
      sameSite: "lax",
      secure: req.nextUrl.protocol === "https:",
      ...(["openingsignal.com", "www.openingsignal.com"].includes(req.nextUrl.hostname)
        ? { domain: "openingsignal.com" }
        : {}),
    });

    return response;
  }

  // Check if the route is public
  const isPublicRoute = publicRoutes.some(route => {
    if (route === "/") return pathname === "/";

    return pathname === route || pathname.startsWith(route + "/");
  });

  // Allow API routes and static files to pass through
  if (pathname.startsWith("/api/") || pathname.startsWith("/_next/")) {
    return NextResponse.next();
  }

  // Public routes don't require authentication
  if (isPublicRoute) {
    return NextResponse.next();
  }

  // Protected routes - middleware doesn't enforce auth here
  // Instead, use client-side components to check auth state
  // This avoids issues with redirects and SSR
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Match routes only; skip Next internals and static files in /public.
    "/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|geojson|json|txt|xml|woff2?)$).*)",
  ],
};
