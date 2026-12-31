import { NextResponse, type NextRequest } from "next/server";

const locales = ["en", "zh"];

/**
 * Locale routing (design doc §8.2). v1 content is English-only, so /zh/*
 * is rewritten onto the same English pages; the locale cookie records the
 * visitor's choice for when translated content exists.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const segment = pathname.split("/").filter(Boolean)[0];

  if (!locales.includes(segment)) {
    return NextResponse.next();
  }

  const stripped = pathname.slice(segment.length + 1);
  const url = request.nextUrl.clone();
  url.pathname = stripped.startsWith("/") ? stripped : `/${stripped}`;

  const response = NextResponse.rewrite(url);
  response.cookies.set("locale", segment, { path: "/", sameSite: "lax" });
  return response;
}