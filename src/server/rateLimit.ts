import { TRPCError } from "@trpc/server"

type RateLimitStore = Map<string, { count: number; resetAt: number }>

type RateLimitOptions = {
  key: string
  limit: number
  windowMs: number
}

const store: RateLimitStore = new Map()
const MAX_KEYS = 10_000

const prune = (now: number) => {
  for (const [key, entry] of store) {
    if (entry.resetAt <= now) store.delete(key)
  }
}

/**
 * Simple fixed-window rate limiter. This is process-local, so it is a
 * best-effort protection against brute-force and abuse on a single instance.
 */
export const checkRateLimit = ({ key, limit, windowMs }: RateLimitOptions) => {
  const now = Date.now()

  if (store.size > MAX_KEYS) prune(now)

  const entry = store.get(key)
  if (!entry || entry.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs })
    return { allowed: true, retryAfterMs: 0 }
  }

  entry.count += 1
  if (entry.count > limit) {
    return { allowed: false, retryAfterMs: entry.resetAt - now }
  }
  return { allowed: true, retryAfterMs: 0 }
}

export const enforceRateLimit = (options: RateLimitOptions) => {
  const result = checkRateLimit(options)
  if (!result.allowed) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "Too many requests. Please try again later.",
    })
  }
}

type Headers = Record<string, string | string[] | undefined> | undefined

export const getClientIp = (headers: Headers): string | null => {
  const forwarded = headers?.["x-forwarded-for"]
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded
  const ip = raw?.split(",")[0]?.trim()
  return ip || null
}
