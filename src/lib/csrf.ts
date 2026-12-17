import type { NextRequest } from "next/server";

/**
 * Cookie-authenticated mutation endpoints must originate from the same origin.
 * Compare against the URL host resolved by the framework/proxy, never a client
 * supplied arbitrary Origin allow-list.
 */
export function isSameOriginMutation(request: NextRequest): boolean {
  const originHeader = request.headers.get("origin");
  if (!originHeader) return false;

  let origin: URL;
  try {
    origin = new URL(originHeader);
  } catch {
    return false;
  }

  if (origin.origin !== request.nextUrl.origin) return false;

  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") return false;

  return true;
}
