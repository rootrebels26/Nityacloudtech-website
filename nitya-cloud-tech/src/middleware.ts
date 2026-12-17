import { NextResponse, type NextRequest } from "next/server";

/**
 * Fast gate only: it checks that a session cookie exists.
 *
 * Real authorization happens twice more — the page/layout verifies the cookie
 * signature, and FastAPI re-checks the JWT and the enrollment on every call.
 */
const ADMIN_COOKIE = "nct_admin";
const USER_COOKIE = "nct_user";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isAdminArea = pathname === "/admin" || pathname.startsWith("/admin/");
  const isAdminLogin = pathname === "/admin/login";
  const isInstructorArea = pathname === "/instructor" || pathname.startsWith("/instructor/");
  const isDashboard =
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/") ||
    pathname === "/student" ||
    pathname.startsWith("/student/");
  const isUserLogin = pathname === "/login";

  if ((isAdminArea && !isAdminLogin) || isInstructorArea) {
    if (request.cookies.get(ADMIN_COOKIE)?.value) return NextResponse.next();
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (isDashboard && !isUserLogin) {
    // An admin session is also a valid user session for convenience.
    if (request.cookies.get(USER_COOKIE)?.value || request.cookies.get(ADMIN_COOKIE)?.value) {
      return NextResponse.next();
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin",
    "/admin/:path*",
    "/instructor",
    "/instructor/:path*",
    "/dashboard",
    "/dashboard/:path*",
    "/student",
    "/student/:path*",
  ],
};

