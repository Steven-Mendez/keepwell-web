/**
 * The Keepwell API's paths, when the web app forwards them (no custom domain: the API has no host of
 * its own, so the browser sees one origin and the session cookie is first-party). Used by the
 * rewrites in next.config.ts and by the service worker, which must never cache them.
 *
 * An exact path goes before its `/:path*`: Vercel forwards an empty wildcard as a trailing slash.
 */
export const API_PATHS = [
  "/api/auth/:path*",
  "/me",
  "/sync/:path*",
  "/push/:path*",
  "/mcp",
  "/mcp/:path*",
  "/entitlements/:path*",
  "/webhooks/:path*",
  "/invitations/:path*",
  "/shared/:path*",
  "/health",
  "/openapi.json",
  "/.well-known/oauth-protected-resource",
  "/.well-known/oauth-protected-resource/:path*",
  "/.well-known/oauth-authorization-server",
  "/.well-known/oauth-authorization-server/:path*",
  "/.well-known/openid-configuration",
] as const

const prefixes = API_PATHS.map((path) => path.replace("/:path*", ""))

/** Whether a same-origin path belongs to the API (the service worker's matcher). */
export function isApiPath(pathname: string): boolean {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
}

/**
 * Requests the service worker hands to the network untouched, never to a cache: the API's paths and
 * everything on another origin. That includes Brandfetch's logos (`cdn.brandfetch.io`), which
 * Serwist's `defaultCache` would otherwise keep in its "cross-origin" cache: Brandfetch hasn't
 * allowed storing them, so only the browser's own HTTP cache holds them. Any same-origin `/api/`
 * path too: `defaultCache` would answer those from its "apis" cache for a day when the network is
 * slow, and the app has none of its own, so whatever lives there belongs to the API.
 */
export function isNetworkOnly(url: URL, sameOrigin: boolean): boolean {
  return !sameOrigin || isApiPath(url.pathname) || url.pathname.startsWith("/api/")
}
