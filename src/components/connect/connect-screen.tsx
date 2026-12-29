"use client"

import {
  BotIcon,
  EyeIcon,
  PencilLineIcon,
  ShieldCheckIcon,
  Trash2Icon,
  type LucideIcon,
} from "lucide-react"
import { useEffect, useState } from "react"

import { KWButton } from "@/components/kw/design"
import { BrandMark } from "@/components/kw/brand-mark"
import { KWAppIconTile } from "@/components/kw/kw-icon"
import { useAccount } from "@/hooks/use-account"
import { signInWithApple } from "@/lib/api/account"
import { ApiError } from "@/lib/api/client"
import {
  answerConsent,
  isClaude,
  permissionsFor,
  publicClient,
  returnTarget,
  type Permission,
  type PublicClient,
} from "@/lib/api/connect"
import { passkeysSupported, signInWithPasskey } from "@/lib/api/passkeys"
import { useT, type Translator } from "@/lib/i18n"
import { cn } from "cn"

// The two screens an assistant's connection goes through: sign in (/connect), then allow
// (/connect/consent). Shaped after the consent screens people already know (Google, Slack, GitHub):
// who asks and with which account on one side; what it will see and do, the answer and where it leads
// on the other.

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background md:px-6 md:py-10">
      <div className="grid min-h-svh w-full content-between gap-8 px-5 pt-10 md:min-h-0 md:max-w-4xl md:grid-cols-2 md:gap-12 md:rounded-2xl md:bg-card md:p-10">
        {children}
      </div>
    </main>
  )
}

/** The left side: the two apps, the question and whatever explains who is asking. */
function Intro({
  title,
  client,
  claude,
  children,
}: {
  title: string
  client?: PublicClient | undefined
  claude?: boolean
  children?: React.ReactNode
}) {
  return (
    <header className="flex min-w-0 flex-col items-start gap-6">
      <Pairing client={client} claude={claude} />
      <h1 className="type-title leading-tight text-balance wrap-anywhere">{title}</h1>
      {children}
    </header>
  )
}

/** The assistant and Keepwell, joined by a shield: who is asking whom. */
function Pairing({
  client,
  claude = false,
}: {
  client?: PublicClient | undefined
  claude?: boolean | undefined
}) {
  return (
    <div className="flex items-center gap-3" aria-hidden>
      {claude ? (
        <BrandMark
          brand={{ name: "Claude", domain: "claude.ai" }}
          color="var(--text-secondary)"
          className="size-14 rounded-2xl"
        />
      ) : (
        <span className="flex size-14 items-center justify-center overflow-hidden rounded-2xl bg-secondary type-title-sm text-text-secondary">
          {client?.logo_uri ? (
            // eslint-disable-next-line @next/next/no-img-element -- a client's own logo, any origin
            <img src={client.logo_uri} alt="" className="size-14 object-cover" />
          ) : client?.client_name ? (
            client.client_name.trim().charAt(0).toUpperCase()
          ) : (
            <BotIcon className="size-6" strokeWidth={1.75} />
          )}
        </span>
      )}
      <span className="flex items-center gap-1.5 text-text-faint">
        <span className="h-px w-4 border-t border-dashed border-current" />
        {/* Green only for a client we can vouch for. */}
        <ShieldCheckIcon
          className={cn("size-5", claude && "text-positive")}
          strokeWidth={2}
        />
        <span className="h-px w-4 border-t border-dashed border-current" />
      </span>
      <KWAppIconTile size={56} />
    </div>
  )
}

/** The signed query the authorization server put on this URL; sent back untouched. */
function oauthQuery(): string {
  return typeof window === "undefined" ? "" : window.location.search.slice(1)
}

/**
 * /connect: the authorization server's login page. Signing in with Apple from here carries the
 * signed request along, so Better Auth resumes the authorization (usually on to the consent page).
 */
export function ConnectSignIn() {
  const t = useT()
  const [error, setError] = useState<string>()
  // Passkey support is a browser fact: checked after mounting so the server's HTML matches.
  const [passkeys, setPasskeys] = useState(false)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only known in the browser
    setPasskeys(passkeysSupported())
  }, [])
  return (
    <Frame>
      <Intro title={t.in("web", "Connect Keepwell")}>
        <p className="type-body text-text-secondary">
          {t.in(
            "web",
            "Sign in first. Next you'll see what the assistant is asking for, and you decide."
          )}
        </p>
      </Intro>
      <div className="flex flex-col justify-center gap-3 pb-8 md:pb-0">
        <KWButton
          fill
          size="large"
          onClick={() =>
            void signInWithApple(window.location.href, oauthQuery()).catch(
              (e: unknown) =>
                setError(
                  e instanceof ApiError && e.code === "NOT_INVITED"
                    ? t.in("cloudaccount", "Keepwell accounts are invite-only for now.")
                    : t.in("cloudaccount", "Couldn't reach Keepwell. Try again.")
                )
            )
          }
        >
          {t.in("web", "Sign in with Apple")}
        </KWButton>
        {passkeys ? (
          <KWButton
            fill
            size="large"
            variant="secondary"
            onClick={() =>
              // After a passkey sign-in Better Auth resumes the authorization on its own.
              void signInWithPasskey(oauthQuery()).then(
                () => window.location.reload(),
                () =>
                  setError(t.in("cloudaccount", "Couldn't reach Keepwell. Try again."))
              )
            }
          >
            {t.in("cloudaccount", "Use a passkey")}
          </KWButton>
        ) : null}
        {error ? (
          <p role="alert" className="type-caption text-destructive">
            {error}
          </p>
        ) : null}
        <p className="text-center type-caption text-text-secondary">
          {t.in("web", "Keepwell never shares your password with the assistant.")}
        </p>
      </div>
    </Frame>
  )
}

const PERMISSION_ICON: Record<Permission["kind"], LucideIcon> = {
  see: EyeIcon,
  propose: PencilLineIcon,
  edit: PencilLineIcon,
  delete: Trash2Icon,
  other: ShieldCheckIcon,
}

/** "It will be able to see" / "…to do": a heading and its permissions; nothing when there are none. */
function PermissionGroup({
  t,
  title,
  permissions,
}: {
  t: Translator
  title: string
  permissions: readonly Permission[]
}) {
  if (permissions.length === 0) return null
  return (
    <section className="flex flex-col gap-4">
      <h2 className="type-label text-text-secondary">{title}</h2>
      <ul className="flex flex-col gap-4">
        {permissions.map(({ kind, title, description }) => {
          const Icon = PERMISSION_ICON[kind]
          return (
            <li key={title} className="flex gap-3">
              <span
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-full",
                  kind === "delete"
                    ? "bg-amber-500/12 text-amber-600 dark:text-amber-400"
                    : "bg-secondary text-text-secondary"
                )}
              >
                <Icon className="size-4.5" strokeWidth={2} aria-hidden />
              </span>
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="type-heading wrap-anywhere">
                  {kind === "other" ? title : t.in("web", title)}
                </span>
                {description ? (
                  <span className="type-body text-text-secondary">
                    {t.in("web", description)}
                  </span>
                ) : null}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/**
 * /connect/consent: names the client, everything it will see and do and where the answer goes, and
 * asks explicitly. Nothing is remembered across different clients.
 */
export function ConnectConsent() {
  const t = useT()
  const { state } = useAccount()
  const [client, setClient] = useState<PublicClient>()
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState<"allow" | "deny">()
  // The query is only known in the browser: read after mounting, so the server and the first client
  // render agree (a hydration mismatch otherwise).
  const [params, setParams] = useState<URLSearchParams>()
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the URL is only known after hydration
    setParams(new URLSearchParams(window.location.search))
  }, [])
  const scopes = (params?.get("scope") ?? "").split(" ").filter(Boolean)
  const clientId = params?.get("client_id") ?? ""

  useEffect(() => {
    if (!clientId) return
    publicClient(clientId).then(setClient, () => setFailed(true))
  }, [clientId])

  const answer = async (accept: boolean) => {
    setBusy(accept ? "allow" : "deny")
    try {
      window.location.assign(await answerConsent(accept, oauthQuery()))
    } catch {
      setFailed(true)
      setBusy(undefined)
    }
  }

  if (!params)
    return (
      <Frame>
        <Pairing />
      </Frame>
    )

  if (failed || !clientId) {
    return (
      <Frame>
        <Intro title={t.in("web", "This connection can't continue")}>
          <p className="type-body text-text-secondary">
            {t.in("web", "Start again from the app that asked to connect.")}
          </p>
        </Intro>
      </Frame>
    )
  }

  const redirect = params.get("redirect_uri")
  const name = client?.client_name ?? clientId
  const target = returnTarget(redirect)
  const email = state.status === "signed-in" ? state.me.user.email : undefined
  const { see, act } = permissionsFor(scopes)

  return (
    <Frame>
      <Intro
        title={t.in("web", "%@ wants to use your Keepwell", name)}
        client={client}
        claude={isClaude(clientId, redirect)}
      >
        {email ? (
          <p className="flex max-w-full min-w-0 items-center gap-3">
            <span
              aria-hidden
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary type-label text-text-secondary"
            >
              {email.charAt(0).toUpperCase()}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="type-caption text-text-secondary">
                {t.in("web", "Your Keepwell account")}
              </span>
              <span className="type-label wrap-anywhere">{email}</span>
            </span>
          </p>
        ) : null}
        <p className="type-body text-text-secondary">
          {scopes.includes("offline_access")
            ? t.in("web", "It stays connected until you disconnect it in Settings.")
            : t.in("web", "You can disconnect it any time in Settings.")}
        </p>
      </Intro>

      <div className="flex min-w-0 flex-col gap-6">
        <PermissionGroup
          t={t}
          title={t.in("web", "It will be able to see")}
          permissions={see}
        />
        <PermissionGroup
          t={t}
          title={t.in("web", "It will be able to do")}
          permissions={act}
        />

        <div className="sticky bottom-0 -mx-5 mt-auto flex flex-col gap-3 border-t bg-background px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:static md:mx-0 md:bg-transparent md:px-0 md:pt-6 md:pb-0">
          <div className="grid grid-cols-2 gap-3">
            <KWButton
              fill
              size="large"
              variant="secondary"
              disabled={busy !== undefined}
              onClick={() => void answer(false)}
            >
              {t.in("web", "Deny")}
            </KWButton>
            <KWButton
              fill
              size="large"
              disabled={busy !== undefined || !client}
              onClick={() => void answer(true)}
            >
              {busy === "allow"
                ? t.in("web", "Connecting…")
                : t.in("web", "Allow")}
            </KWButton>
          </div>
          {target ? (
            <p className="text-center type-caption wrap-anywhere text-text-secondary">
              {target.local
                ? t.in("web", "You'll go back to an app on this device (%@).", target.host)
                : t.in("web", "You'll go back to %@.", target.host)}
            </p>
          ) : null}
        </div>
      </div>
    </Frame>
  )
}
