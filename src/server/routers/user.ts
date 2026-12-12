import { z } from "zod"
import { publicProcedure, protectedProcedure, router } from "src/server/trpc"
import db from "db"
import algoliasearch from "algoliasearch"

const client = algoliasearch(process.env.ALGOLIA_APP_ID!, process.env.ALGOLIA_API_ADMIN_KEY!)
const usersIndex = client.initIndex(`${process.env.ALGOLIA_PREFIX}_users`)

const handleSchema = z
  .string()
  .trim()
  .min(2)
  .max(40)
  .regex(/^[a-zA-Z0-9._-]+$/, "Handle can only contain letters, numbers, dots, underscores, and hyphens")

const displayNameSchema = z.string().trim().max(80)
const aboutMeSchema = z.string().max(150)
const pronounSchema = z.string().trim().max(40)
const websiteSchema = z.string().trim().max(2048)
const avatarSchema = z.string().trim().max(2048)

export const userRouter = router({
  getCurrentUser: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.userId) return null
    const user = await db.user.findFirst({
      where: { id: ctx.userId },
      select: {
        id: true,
        handle: true,
        displayName: true,
        pronoun: true,
        email: true,
        emailIsVerified: true,
        role: true,
        icon: true,
        aboutMe: true,
        website: true,
        isOnboarded: true,
      },
    })
    return user
  }),

  getUserInfo: publicProcedure
    .input(
      z.object({
        userId: z.number().int().positive().optional(),
        userHandle: z.string().trim().max(100).optional(),
      })
    )
    .query(async ({ input }) => {
      const { userId, userHandle } = input
      if (!userId && !userHandle) return null
      return await db.user.findFirst({
        where: userId ? { id: userId } : { handle: userHandle },
        select: {
          id: true,
          handle: true,
          displayName: true,
          pronoun: true,
          icon: true,
          aboutMe: true,
          website: true,
        },
      })
    }),

  changeAvatar: protectedProcedure
    .input(z.object({ avatar: avatarSchema }))
    .mutation(async ({ input, ctx }) => {
      const result = await db.user.update({
        where: { id: ctx.userId },
        data: { icon: input.avatar },
      })
      await usersIndex.partialUpdateObject({ objectID: ctx.userId, icon: input.avatar })
      return result
    }),

  changeDisplayName: protectedProcedure
    .input(z.object({ displayName: displayNameSchema }))
    .mutation(async ({ input, ctx }) => {
      return await db.user.update({
        where: { id: ctx.userId },
        data: { displayName: input.displayName },
      })
    }),

  changeEmail: protectedProcedure
    .input(z.object({ email: z.string().trim().toLowerCase().email() }))
    .mutation(async ({ input, ctx }) => {
      const result = await db.user.update({
        where: { id: ctx.userId },
        data: { email: input.email, emailIsVerified: false },
      })
      // Any outstanding verification links were sent to the old address.
      await db.token.deleteMany({ where: { userId: ctx.userId, type: "VERIFY_EMAIL" } })
      return result
    }),

  changeUserHandle: protectedProcedure
    .input(z.object({ handle: handleSchema }))
    .mutation(async ({ input, ctx }) => {
      return await db.user.update({
        where: { id: ctx.userId },
        data: { handle: input.handle },
      })
    }),

  changeUserInfo: protectedProcedure
    .input(
      z.object({
        handle: handleSchema,
        displayName: displayNameSchema.optional().nullable(),
        pronoun: pronounSchema.optional().nullable(),
        aboutMe: aboutMeSchema.optional().nullable(),
        website: websiteSchema.optional().nullable(),
        icon: avatarSchema.optional().nullable(),
        isOnboarded: z.boolean().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const result = await db.user.update({ where: { id: ctx.userId }, data: { ...input } })
      await usersIndex.partialUpdateObject({
        objectID: ctx.userId,
        ...input,
        updatedAt_timestamp: Date.now(),
      })
      return result
    }),

  changeReviewAnonimity: protectedProcedure
    .input(z.object({ articleId: z.string(), isAnonymous: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
      const [review] = await db.$transaction([
        db.reviewAnswers.updateMany({
          where: { articleId: input.articleId, userId: ctx.userId },
          data: { isAnonymous: input.isAnonymous },
        }),
        db.reviewComments.updateMany({
          where: { articleId: input.articleId, userId: ctx.userId },
          data: { isAnonymous: input.isAnonymous },
        }),
      ])
      return review
    }),

  deleteUser: protectedProcedure.mutation(async ({ ctx }) => {
    const result = await db.user.delete({ where: { id: ctx.userId } })
    await usersIndex.deleteObject(String(ctx.userId))
    return result
  }),
})
