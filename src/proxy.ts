import { clerkMiddleware } from "@clerk/nextjs/server";

export default clerkMiddleware();

// Run Clerk only where the server reads the session: My Meds (its server actions post there), the sign-in
// and sign-up pages, and the API. Every other page is prerendered and served from the CDN; running
// middleware on them sends each request through Vercel's compute (Fast Origin Transfer) for nothing.
// The account menu on those pages reads the session in the browser and needs no middleware.
// /api/rxnorm is left out: it's an anonymous, CDN-cached lookup that needs no session.
export const config = {
  matcher: [
    "/my-meds",
    "/my-meds/:path*",
    "/sign-in/:path*",
    "/sign-up/:path*",
    "/(api(?!/rxnorm)|trpc)(.*)",
  ],
};
