import { NextRequest, NextResponse } from "next/server";

import {
  SECONDS_IN_DAY,
  Theme,
  THEME_COOKIE,
  Themes,
  USER_COOKIE
} from "./lib/types";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasToken = request.cookies.get(USER_COOKIE);

  let response: NextResponse;

  // Redirect based on auth state
  if (pathname !== "/login") {
    if (!hasToken) {
      response = NextResponse.redirect(new URL("/login", request.url));
    } else {
      response = NextResponse.next();
    }
  } else if (hasToken) {
    response = NextResponse.redirect(new URL("/", request.url));
  } else {
    response = NextResponse.next();
  }

  // Ensure a theme cookie is set for styling
  const themeCookie = request.cookies.get(THEME_COOKIE);
  if (!themeCookie || !Themes.includes(themeCookie.value as Theme)) {
    const theme = Themes[Math.floor(Math.random() * Themes.length)];
    response.cookies.set(THEME_COOKIE, theme, {
      maxAge: SECONDS_IN_DAY * 7,
      path: "/"
    });
  }

  return response;
}

// Limit proxy to pages and exclude static assets/Next internals
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|assets/).*)"]
};
