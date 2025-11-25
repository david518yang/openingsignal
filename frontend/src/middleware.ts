import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

// Define public routes that don't require authentication
const isPublicRoute = createRouteMatcher([
  "/",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/paywall",
  "/test",
  "/success",
  "/checkout/success",
  "/api(.*)", // API routes - don't protect but allow auth() to be called
]);

export default clerkMiddleware(async (auth, req) => {
  // If user is trying to access a protected route
  if (!isPublicRoute(req)) {
    // Protect the route - requires authentication
    await auth.protect();
    // Don't check paid status here - let the client component handle it
    // This avoids caching issues and is more reliable
  }
});

export const config = {
  matcher: [
    // Match everything except static files and Next.js internals
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
