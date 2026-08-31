import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Define public routes that don't require authentication
const publicRoutes = [
  "/",
  "/sign-in",
  "/sign-up",
  "/migrate",
  "/poteto-mode",
  "/auth/callback",
  "/pricing",
  "/test",
  "/success",
  "/checkout/success",
  "/checkout/activate",
];

export function middleware(req: NextRequest) {
  const pathname = req.nextUrl.pathname;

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
    // Match everything except static files and Next.js internals
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
