function allowedOrigins(request: Request): Set<string> {
  const origins = new Set<string>();
  try { origins.add(new URL(request.url).origin); } catch { /* ignore invalid request url */ }
  for (const configured of [process.env.APP_URL, process.env.NEXT_PUBLIC_APP_URL]) {
    if (!configured?.trim()) continue;
    try { origins.add(new URL(configured.trim()).origin); } catch { /* ignore invalid env url */ }
  }
  return origins;
}

/** Reject cross-origin browser requests to cookie-authenticated mutations. */
export function isSameOriginRequest(request: Request): boolean {
  const allowed = allowedOrigins(request);
  const origin = request.headers.get("origin");
  if (origin) {
    try { if (!allowed.has(new URL(origin).origin)) return false; }
    catch { return false; }
  } else if (request.headers.get("sec-fetch-site") !== "same-origin") {
    // Cookie-authenticated browser mutations must prove same-origin provenance.
    return false;
  }
  return request.headers.get("sec-fetch-site") !== "cross-site";
}
