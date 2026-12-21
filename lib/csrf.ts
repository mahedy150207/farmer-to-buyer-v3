/** Reject cross-origin browser requests to cookie-authenticated mutations. */
export function isSameOriginRequest(request: Request): boolean {
  const expected = new URL(request.url).origin;
  const origin = request.headers.get("origin");
  if (origin) {
    try { if (new URL(origin).origin !== expected) return false; }
    catch { return false; }
  } else if (request.headers.get("sec-fetch-site") !== "same-origin") {
    // Cookie-authenticated browser mutations must prove same-origin provenance.
    return false;
  }
  return request.headers.get("sec-fetch-site") !== "cross-site";
}
