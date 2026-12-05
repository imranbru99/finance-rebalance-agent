import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "./lib/jwt";

const APP_PREFIXES = ["/desk", "/holdings", "/targets", "/runs", "/notifications", "/settings"];

function isAppPath(pathname: string) {
  return APP_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function isAdminPath(pathname: string) {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

function isExportPath(pathname: string) {
  return pathname.startsWith("/api/export/");
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const needsSession = isAppPath(pathname) || isAdminPath(pathname) || isExportPath(pathname);
  if (!needsSession) return NextResponse.next();

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.search = "";
    if (!isExportPath(pathname)) login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  const claims = await verifySession(token);
  if (!claims) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.search = "";
    login.searchParams.set("next", pathname);
    const response = NextResponse.redirect(login);
    response.cookies.delete(SESSION_COOKIE);
    return response;
  }

  const staff = claims.role === "ADMIN" || claims.role === "STAFF";
  if ((isAdminPath(pathname) || isExportPath(pathname)) && !staff) {
    const denied = request.nextUrl.clone();
    denied.pathname = "/403";
    denied.search = "";
    return NextResponse.redirect(denied);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/desk",
    "/desk/:path*",
    "/holdings",
    "/holdings/:path*",
    "/targets",
    "/targets/:path*",
    "/runs",
    "/runs/:path*",
    "/notifications",
    "/notifications/:path*",
    "/settings",
    "/settings/:path*",
    "/admin",
    "/admin/:path*",
    "/api/export/:path*",
  ],
};
