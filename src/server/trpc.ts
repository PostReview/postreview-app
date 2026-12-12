import { initTRPC, TRPCError } from "@trpc/server"
import { getServerSession, type Session } from "next-auth"
import { authOptions } from "src/server/auth"
import db from "db"
import type { CreateNextContextOptions } from "@trpc/server/adapters/next"

export const createContext = async (opts: CreateNextContextOptions) => {
  const session = await getServerSession(opts.req, opts.res, authOptions)
  return {
    db,
    session: session as Session | null,
    userId: (session?.user as { id: number } | undefined)?.id ?? null,
  }
}

export type Context = Awaited<ReturnType<typeof createContext>>

const t = initTRPC.context<Context>().create()

export const router = t.router
export const publicProcedure = t.procedure

export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session?.user) {
    throw new TRPCError({ code: "UNAUTHORIZED" })
  }
  return next({
    ctx: {
      session: ctx.session as Session & { user: { id: number } },
      userId: ctx.userId as number,
    },
  })
})
