import { TRPCError } from "@trpc/server"
import { z } from "zod"
import { hash as secureHash, verify as secureVerify, VALID, VALID_NEEDS_REHASH } from "src/server/secure-password"
import { generateToken, hash256 } from "src/server/crypto"
import { publicProcedure, protectedProcedure, router } from "src/server/trpc"
import { enforceRateLimit } from "src/server/rateLimit"
import db from "db"
import { getAppOrigin } from "src/server/appOrigin"
import sendEmailWithTemplate from "mailers/sendEmailWithTemplate"
import { forgotPasswordMailer } from "mailers/forgotPasswordMailer"
import algoliasearch from "algoliasearch"

const client = algoliasearch(process.env.ALGOLIA_APP_ID!, process.env.ALGOLIA_API_ADMIN_KEY!)
const usersIndex = client.initIndex(`${process.env.ALGOLIA_PREFIX}_users`)

const passwordSchema = z.string().min(10).max(100)
const handleSchema = z
  .string()
  .trim()
  .min(2)
  .max(40)
  .regex(/^[a-zA-Z0-9._-]+$/, "Handle can only contain letters, numbers, dots, underscores, and hyphens")

const VERIFY_EMAIL_TOKEN_TYPE = "VERIFY_EMAIL"
const VERIFY_EMAIL_TTL_MS = 24 * 60 * 60 * 1000

const createVerificationToken = async (user: { id: number; email: string }) => {
  const token = generateToken(32)
  const hashedToken = hash256(token)
  const expiresAt = new Date(Date.now() + VERIFY_EMAIL_TTL_MS)

  await db.token.deleteMany({ where: { userId: user.id, type: VERIFY_EMAIL_TOKEN_TYPE } })
  await db.token.create({
    data: {
      user: { connect: { id: user.id } },
      type: VERIFY_EMAIL_TOKEN_TYPE,
      expiresAt,
      hashedToken,
      sentTo: user.email,
    },
  })

  return token
}

export const authRouter = router({
  login: publicProcedure
    .input(z.object({ email: z.string().email(), password: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const email = input.email.toLowerCase().trim()
      enforceRateLimit({
        key: `login-ip:${ctx.ip ?? "unknown"}`,
        limit: 40,
        windowMs: 60_000,
      })
      enforceRateLimit({
        key: `login:${ctx.ip ?? "unknown"}:${email}`,
        limit: 10,
        windowMs: 60_000,
      })

      const user = await db.user.findFirst({ where: { email } })
      if (!user?.hashedPassword) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid credentials" })
      }

      try {
        const result = await secureVerify(user.hashedPassword, input.password.trim())

        if (result === VALID_NEEDS_REHASH) {
          const improvedHash = await secureHash(input.password.trim())
          await db.user.update({ where: { id: user.id }, data: { hashedPassword: improvedHash } })
        }
      } catch {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid credentials" })
      }

      return { id: user.id, email: user.email, name: user.displayName || user.handle, image: user.icon }
    }),

  signup: publicProcedure
    .input(z.object({ email: z.string().email(), handle: handleSchema, password: passwordSchema }))
    .mutation(async ({ input, ctx }) => {
      enforceRateLimit({
        key: `signup:${ctx.ip ?? "unknown"}`,
        limit: 5,
        windowMs: 60 * 60 * 1000,
      })

      const { email, handle, password } = input
      const hashedPassword = await secureHash(password.trim())

      const user = await db.user.create({
        data: { email: email.toLowerCase().trim(), handle, hashedPassword, role: "USER" },
        select: {
          id: true,
          handle: true,
          displayName: true,
          pronoun: true,
          email: true,
          role: true,
          icon: true,
          createdAt: true,
          updatedAt: true,
        },
      })

      const verificationToken = await createVerificationToken(user)
      const origin = getAppOrigin()
      const datetime = new Date()

      await sendEmailWithTemplate({
        From: "'PostReview'<info@postreview.org>",
        To: user.email,
        TemplateAlias: "welcome",
        TemplateModel: {
          product_url: process.env.PUBLIC_URL,
          name: user.handle,
          action_url: `${origin}/verify-email/${verificationToken}?userId=${user.id}`,
          support_url: "info@postreview.org",
          year: datetime.getFullYear(),
        },
      })

      await usersIndex.saveObject({
        objectID: user.id,
        handle: user.handle,
        displayName: user.displayName,
        pronoun: user.pronoun,
        icon: user.icon,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      })

      return user
    }),

  forgotPassword: publicProcedure
    .input(z.object({ email: z.string().email() }))
    .mutation(async ({ input, ctx }) => {
      const email = input.email.toLowerCase().trim()
      enforceRateLimit({
        key: `forgot-password-ip:${ctx.ip ?? "unknown"}`,
        limit: 20,
        windowMs: 15 * 60 * 1000,
      })
      enforceRateLimit({
        key: `forgot-password:${ctx.ip ?? "unknown"}:${email}`,
        limit: 5,
        windowMs: 15 * 60 * 1000,
      })

      const user = await db.user.findFirst({ where: { email } })

      const token = generateToken()
      const hashedToken = hash256(token)
      const expiresAt = new Date()
      expiresAt.setHours(expiresAt.getHours() + 4)

      if (user) {
        await db.token.deleteMany({ where: { type: "RESET_PASSWORD", userId: user.id } })
        await db.token.create({
          data: {
            user: { connect: { id: user.id } },
            type: "RESET_PASSWORD",
            expiresAt,
            hashedToken,
            sentTo: user.email,
          },
        })
        await forgotPasswordMailer({ to: user.email, token }).send()
      } else {
        await new Promise((resolve) => setTimeout(resolve, 750))
      }
    }),

  resetPassword: publicProcedure
    .input(
      z
        .object({
          password: passwordSchema,
          passwordConfirmation: passwordSchema,
          token: z.string().min(1).max(512),
        })
        .refine((data) => data.password === data.passwordConfirmation, {
          message: "Passwords don't match",
          path: ["passwordConfirmation"],
        })
    )
    .mutation(async ({ input, ctx }) => {
      enforceRateLimit({
        key: `reset-password:${ctx.ip ?? "unknown"}`,
        limit: 10,
        windowMs: 60 * 60 * 1000,
      })

      const { password, token } = input
      const hashedToken = hash256(token)
      const possibleToken = await db.token.findFirst({
        where: { hashedToken, type: "RESET_PASSWORD" },
        include: { user: true },
      })

      if (!possibleToken) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Reset password link is invalid or it has expired.",
        })
      }

      if (possibleToken.expiresAt < new Date()) {
        await db.token.delete({ where: { id: possibleToken.id } })
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Reset password link is invalid or it has expired.",
        })
      }

      await db.token.delete({ where: { id: possibleToken.id } })

      const hashedPassword = await secureHash(password.trim())
      await db.user.update({
        where: { id: possibleToken.userId },
        data: { hashedPassword },
      })

      await db.session.deleteMany({ where: { userId: possibleToken.userId } })
      return true
    }),

  verifyEmail: publicProcedure
    .input(
      z.object({
        code: z.string().min(1).max(512),
        userId: z.number().int().positive(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      enforceRateLimit({
        key: `verify-email:${ctx.ip ?? "unknown"}`,
        limit: 20,
        windowMs: 60_000,
      })

      const hashedToken = hash256(input.code)
      const token = await db.token.findFirst({
        where: {
          hashedToken,
          type: VERIFY_EMAIL_TOKEN_TYPE,
          userId: input.userId,
        },
        include: { user: true },
      })

      if (!token) return false

      if (token.expiresAt < new Date()) {
        await db.token.delete({ where: { id: token.id } })
        return false
      }

      await db.$transaction([
        db.user.update({ where: { id: token.userId }, data: { emailIsVerified: true } }),
        db.token.delete({ where: { id: token.id } }),
      ])

      await usersIndex.saveObject({
        objectID: token.user.id,
        name: token.user.handle,
        displayName: token.user.displayName,
        icon: token.user.icon,
      })

      return true
    }),

  resendVerification: protectedProcedure.mutation(async ({ ctx }) => {
    enforceRateLimit({
      key: `resend-verification:${ctx.userId}`,
      limit: 5,
      windowMs: 60 * 60 * 1000,
    })

    const user = await db.user.findFirst({ where: { id: ctx.userId } })
    if (!user) throw new TRPCError({ code: "NOT_FOUND" })

    const verificationToken = await createVerificationToken(user)
    const origin = getAppOrigin()

    await sendEmailWithTemplate({
      From: "hello@postreview.org",
      To: user.email,
      TemplateAlias: "welcome",
      TemplateModel: {
        product_url: process.env.PUBLIC_URL,
        product_name: "PostReview",
        name: user.handle,
        expire_in: 24,
        action_url: `${origin}/verify-email/${verificationToken}?userId=${user.id}`,
        operating_system: "operating_system_Value",
        browser_name: "browser_name_Value",
        support_url: "hello@postreview.org",
        company_name: "PostReview",
        company_address: "",
      },
    })
    return true
  }),

  changePassword: protectedProcedure
    .input(z.object({ currentPassword: z.string(), newPassword: passwordSchema }))
    .mutation(async ({ input, ctx }) => {
      enforceRateLimit({
        key: `change-password:${ctx.userId}`,
        limit: 10,
        windowMs: 60 * 60 * 1000,
      })

      const { currentPassword, newPassword } = input
      const user = await db.user.findFirst({ where: { id: ctx.userId } })
      if (!user?.hashedPassword) throw new TRPCError({ code: "NOT_FOUND" })

      try {
        await secureVerify(user.hashedPassword, currentPassword)
      } catch {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Current password is incorrect" })
      }

      const hashedPassword = await secureHash(newPassword.trim())
      await db.user.update({ where: { id: user.id }, data: { hashedPassword } })
      // Invalidate any outstanding password-reset links.
      await db.token.deleteMany({ where: { userId: user.id, type: "RESET_PASSWORD" } })
      return true
    }),
})
