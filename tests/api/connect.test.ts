import { describe, expect, it } from "vitest"

import { isClaude, permissionsFor, returnTarget } from "@/lib/api/connect"
import { hasString } from "@/lib/i18n"

const kinds = (...scopes: string[]) => {
  const { see, act } = permissionsFor(scopes)
  return [see.map(({ kind }) => kind), act.map(({ kind }) => kind)]
}

describe("consent screen", () => {
  it("says what the scopes amount to: full control replaces proposing", () => {
    expect(kinds("read", "offline_access")).toEqual([["see"], []])
    expect(kinds("read", "write")).toEqual([["see"], ["propose"]])
    expect(kinds("read", "write", "manage")).toEqual([["see"], ["edit", "delete"]])
  })

  it("never hides a scope it doesn't know", () => {
    expect(permissionsFor(["read", "export"]).act).toEqual([{ kind: "other", title: "export" }])
  })

  it("has every permission's text in Spanish", () => {
    for (const scopes of [["read", "write"], ["manage"]]) {
      const { see, act } = permissionsFor(scopes)
      for (const { title, description } of [...see, ...act]) {
        expect(hasString(title, "web"), title).toBe(true)
        expect(hasString(description ?? "", "web"), description).toBe(true)
      }
    }
  })

  it("names where the answer really goes", () => {
    expect(returnTarget("http://localhost:46975/callback")).toEqual({ host: "localhost:46975", local: true })
    expect(returnTarget("https://claude.ai/api/mcp/auth_callback")).toEqual({ host: "claude.ai", local: false })
    expect(returnTarget("https://localhost.evil.com/x")?.local).toBe(false)
    expect(returnTarget("nonsense")).toBeUndefined()
    expect(returnTarget(null)).toBeUndefined()
  })

  it("shows Claude's logo only for claude.ai itself", () => {
    expect(isClaude("https://claude.ai/oauth/claude-code-client-metadata", "http://localhost:1/callback")).toBe(true)
    expect(isClaude("registered-client", "https://claude.ai/api/mcp/auth_callback")).toBe(true)
    expect(isClaude("Claude", "http://localhost:1/callback")).toBe(false)
    expect(isClaude("https://claude.ai.evil.com/x", "https://evil.com/?u=https://claude.ai")).toBe(false)
  })
})
