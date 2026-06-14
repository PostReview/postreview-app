import { TRPCError } from "@trpc/server"
import { z } from "zod"
import { hash as secureHash, verify as secureVerify, VALID, VALID_NEEDS_REHASH } from "src/server/secure-password"
import { generateToken, hash256 } from "src/server/crypto"
import { publicProcedure, protectedProcedure, router } from "src/server/trpc"
import db from "db"
import { generateCode, verifyCode } from "src/auth/verify-email-utils"
import sendEmailWithTemplate from "mailers/sendEmailWithTemplate"
import { forgotPasswordMailer } from "mailers/forgotPasswordMailer"
import algoliasearch from "algoliasearch"

const client = algoliasearch(process.env.ALGOLIA_APP_ID!, process.env.ALGOLIA_API_ADMIN_KEY!)
const usersIndex = client.initIndex(`${process.env.ALGOLIA_PREFIX}_users`)

const passwordSchema = z.string().min(10).max(100)

export const authRouter = router({
  login: publicProcedure
    .input(z.object({ email: z.string().email(), password: z.string() }))
    .mutation(async ({ input }) => {
      const { email, password } = input
      const user = await db.user.findFirst({ where: { email: email.toLowerCase().trim() } })
      if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid credentials" })

      const result = await secureVerify(user.hashedPassword!, password.trim())

      if (result === VALID_NEEDS_REHASH) {
        const improvedHash = await secureHash(password.trim())
        await db.user.update({ where: { id: user.id }, data: { hashedPassword: improvedHash } })
      }

      return { id: user.id, email: user.email, name: user.displayName || user.handle, image: user.icon }
    }),

  signup: publicProcedure
    .input(z.object({ email: z.string().email(), handle: z.string(), password: passwordSchema }))
    .mutation(async ({ input }) => {
      const { email, handle, password } = input
      const hashedPassword = await secureHash(password.trim())

      const user = await db.user.create({
        data: { email: email.toLowerCase().trim(), handle, hashedPassword, role: "USER" },
        select: { id: true, handle: true, displayName: true, email: true, role: true },
      })

      const addedUser = await db.user.findFirst({ where: { handle } })
      const emailCode = await generateCode(hashedPassword)
      const origin = process.env.APP_ORIGIN || process.env.BLITZ_DEV_SERVER_ORIGIN
      const datetime = new Date()

      await sendEmailWithTemplate({
        From: "'PostReview'<info@postreview.org>",
        To: user.email,
        TemplateAlias: "welcome",
        TemplateModel: {
          product_url: process.env.PUBLIC_URL,
          name: addedUser?.handle,
          action_url: `${origin}/verify-email/${emailCode}?userId=${user.id}`,
          support_url: "info@postreview.org",
          year: datetime.getFullYear(),
        },
      })

      await usersIndex.saveObject({
        objectID: addedUser?.id,
        handle: addedUser?.handle,
        displayName: addedUser?.displayName,
        pronoun: addedUser?.pronoun,
        icon: addedUser?.icon,
        createdAt: addedUser?.createdAt,
        updatedAt: addedUser?.updatedAt,
      })

      return user
    }),

  forgotPassword: publicProcedure
    .input(z.object({ email: z.string().email() }))
    .mutation(async ({ input }) => {
      const { email } = input
      const user = await db.user.findFirst({ where: { email: email.toLowerCase() } })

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
    .input(z.object({ password: passwordSchema, passwordConfirmation: passwordSchema, token: z.string() }).refine(
      (data) => data.password === data.passwordConfirmation,
      { message: "Passwords don't match", path: ["passwordConfirmation"] }
    ))
    .mutation(async ({ input }) => {
      const { password, token } = input
      const hashedToken = hash256(token)
      const possibleToken = await db.token.findFirst({
        where: { hashedToken, type: "RESET_PASSWORD" },
        include: { user: true },
      })

      if (!possibleToken) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Reset password link is invalid or it has expired." })
      }

      await db.token.delete({ where: { id: possibleToken.id } })

      if (possibleToken.expiresAt < new Date()) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Reset password link is invalid or it has expired." })
      }

      const hashedPassword = await secureHash(password.trim())
      await db.user.update({
        where: { id: possibleToken.userId },
        data: { hashedPassword },
      })

      await db.session.deleteMany({ where: { userId: possibleToken.userId } })
      return true
    }),

  verifyEmail: publicProcedure
    .input(z.object({ code: z.string(), userId: z.number() }))
    .mutation(async ({ input }) => {
      const { code, userId } = input
      const user = await db.user.findUnique({ where: { id: userId } })
      if (!user?.hashedPassword) return false

      try {
        const result = await secureVerify(user.hashedPassword, code)
        const isValid = result === VALID || result === VALID_NEEDS_REHASH
        if (isValid) {
          await db.user.update({ where: { id: userId }, data: { emailIsVerified: true } })
          await usersIndex.saveObject({
            objectID: user.id,
            name: user.handle,
            displayName: user.displayName,
            icon: user.icon,
          })
          return true
        }
      } catch {
        return false
      }
      return false
    }),

  resendVerification: protectedProcedure.mutation(async ({ ctx }) => {
    const user = await db.user.findFirst({ where: { id: ctx.userId } })
    if (!user?.hashedPassword) throw new TRPCError({ code: "NOT_FOUND" })

    const emailCode = await generateCode(user.hashedPassword)
    const origin = process.env.APP_ORIGIN || process.env.BLITZ_DEV_SERVER_ORIGIN

    await sendEmailWithTemplate({
      From: "hello@postreview.org",
      To: user.email,
      TemplateAlias: "welcome",
      TemplateModel: {
        product_url: process.env.PUBLIC_URL,
        product_name: "PostReview",
        name: user.handle,
        expire_in: 30,
        action_url: `${origin}/verify-email/${emailCode}?userId=${user.id}`,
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
      const { currentPassword, newPassword } = input
      const user = await db.user.findFirst({ where: { id: ctx.userId } })
      if (!user) throw new TRPCError({ code: "NOT_FOUND" })

      try {
        await secureVerify(user.hashedPassword!, currentPassword)
      } catch {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Current password is incorrect" })
      }

      const hashedPassword = await secureHash(newPassword.trim())
      await db.user.update({ where: { id: user.id }, data: { hashedPassword } })
      return true
    }),
})
