import { NextResponse, type NextRequest } from "next/server";

const ACCESS_COOKIE = "sunphora_access";
const REFRESH_COOKIE = "sunphora_refresh";
const PUBLIC_PATHS = ["/", "/about", "/services", "/blog", "/careers", "/contact", "/clients-partners", "/testimonials", "/faqs", "/privacy-policy", "/terms-of-service", "/login", "/register"];
const AUTH_ONLY_PATHS = ["/login", "/register"];

function isPublicPath(pathname: string) {
  return PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = request.cookies.has(ACCESS_COOKIE) || request.cookies.has(REFRESH_COOKIE);
  const isPublic = isPublicPath(pathname);
  const isAuthOnly = AUTH_ONLY_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));

  if (!hasSession && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (hasSession && isAuthOnly) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
