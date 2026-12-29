import { api } from "./client"

export interface PublicClient {
  client_id: string
  client_name?: string
  client_uri?: string
  logo_uri?: string
}

export interface ConnectedClient {
  client_id: string
  name: string | null
  uri: string | null
  scopes: string[]
  connected_at: string
}

/** What an MCP client is called and where it comes from, for the consent screen. Needs a session. */
export function publicClient(clientId: string): Promise<PublicClient> {
  return api(
    `/api/auth/oauth2/public-client?client_id=${encodeURIComponent(clientId)}`
  )
}

/**
 * Answers the consent screen. `oauthQuery` is the signed query the authorization server put on this
 * page's URL; the answer says where to send the browser (back to the client, with a code or an error).
 */
export async function answerConsent(
  accept: boolean,
  oauthQuery: string
): Promise<string> {
  const { url } = await api<{ url: string }>("/api/auth/oauth2/consent", {
    method: "POST",
    body: JSON.stringify({ accept, oauth_query: oauthQuery }),
  })
  return url
}

export async function connectedClients(): Promise<ConnectedClient[]> {
  return (await api<{ clients: ConnectedClient[] }>("/mcp/clients")).clients
}

export async function revokeClient(clientId: string): Promise<void> {
  await api(`/mcp/clients/${encodeURIComponent(clientId)}`, {
    method: "DELETE",
  })
}

export async function disconnectAll(): Promise<void> {
  await api("/mcp/disconnect-all", { method: "POST", body: "{}" })
}

export type Permission = { kind: "see" | "propose" | "edit" | "delete" | "other"; title: string; description?: string }

/**
 * What the requested scopes amount to, as the person reads it: what the client will see and what it
 * will do. `manage` replaces `write` (its changes apply directly instead of waiting to be confirmed),
 * so the two never show together. A scope this build doesn't know is listed by its name, not hidden.
 */
export function permissionsFor(scopes: readonly string[]): { see: Permission[]; act: Permission[] } {
  const see: Permission[] = []
  const act: Permission[] = []
  if (scopes.includes("read")) see.push({ kind: "see", title: "Your finances", description: "Accounts, balances, movements, budgets and upcoming payments" })
  if (scopes.includes("manage")) {
    act.push(
      { kind: "edit", title: "Create and edit your data", description: "Accounts, movements, categories, budgets, goals, loans and debts, without waiting for you to confirm" },
      { kind: "delete", title: "Delete data", description: "It asks you in the chat before each delete, and deletes can be undone for 30 days." }
    )
  } else if (scopes.includes("write")) {
    act.push({ kind: "propose", title: "Propose movements", description: "Movements and recurring payments it records wait for you to confirm them" })
  }
  const known = ["read", "write", "manage", "offline_access"]
  for (const scope of scopes) if (!known.includes(scope)) act.push({ kind: "other", title: scope })
  return { see, act }
}

function parseURL(text: string | null | undefined): URL | undefined {
  return text && URL.canParse(text) ? new URL(text) : undefined
}

/** Where "Allow" really sends the browser; `local` when that is an app on this device. */
export function returnTarget(redirectUri: string | null | undefined): { host: string; local: boolean } | undefined {
  const url = parseURL(redirectUri)
  if (!url) return undefined
  return { host: url.host, local: ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) }
}

/**
 * Whether the client is really Claude: its id is a document served by claude.ai, or the answer goes
 * back there. Its name, site and logo prove nothing: any client can register with those.
 */
export function isClaude(clientId: string, redirectUri: string | null | undefined): boolean {
  return [clientId, redirectUri].some((text) => {
    const url = parseURL(text)
    return url?.protocol === "https:" && url.host === "claude.ai"
  })
}
