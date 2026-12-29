import { describe, expect, it } from "vitest"

import { API_PATHS, isApiPath, isNetworkOnly } from "@/lib/api/proxied-paths"

describe("proxied API paths", () => {
  it("covers the API and nothing of the app", () => {
    for (const path of ["/me", "/sync/pull", "/api/auth/callback/apple", "/mcp", "/.well-known/oauth-authorization-server/api/auth", "/invitations/claim"]) {
      expect(isApiPath(path)).toBe(true)
    }
    for (const path of ["/", "/settings", "/connect", "/connect/consent", "/.well-known/apple-app-site-association", "/media", "/summary"]) {
      expect(isApiPath(path)).toBe(false)
    }
  })

  it("lists an exact path before its wildcard, or Vercel forwards it with a trailing slash the API answers 404", () => {
    const paths: readonly string[] = API_PATHS
    for (const path of paths.filter((path) => paths.includes(`${path}/:path*`))) {
      expect(paths.indexOf(path), path).toBeLessThan(paths.indexOf(`${path}/:path*`))
    }
  })

  it("keeps Brandfetch's logos out of the service worker's caches", () => {
    const logo = new URL("https://cdn.brandfetch.io/domain/spotify.com/w/128/h/128/theme/dark/fallback/404/type/icon?c=id")
    expect(isNetworkOnly(logo, false)).toBe(true)
    expect(isNetworkOnly(new URL("https://keepwell.app/summary"), true)).toBe(false)
  })

  it("never caches the API's answers, sync included, on this origin or the API's", () => {
    for (const path of ["/sync/pull?since=1", "/me", "/api/auth/session", "/api/anything-new", "/push/devices/x"]) {
      expect(isNetworkOnly(new URL(`https://keepwell.app${path}`), true)).toBe(true)
    }
    expect(isNetworkOnly(new URL("https://api.keepwell.app/sync/pull"), false)).toBe(true)
  })
})
