import { z } from "zod"
import { TRPCError } from "@trpc/server"
import { publicProcedure, protectedProcedure, router } from "src/server/trpc"
import db from "db"
import algoliasearch from "algoliasearch"

const client = algoliasearch(process.env.ALGOLIA_APP_ID!, process.env.ALGOLIA_API_ADMIN_KEY!)
const usersIndex = client.initIndex(`${process.env.ALGOLIA_PREFIX}_users`)

export const userRouter = router({
  getCurrentUser: protectedProcedure.query(async ({ ctx }) => {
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
    .input(z.object({ userId: z.number().optional(), userHandle: z.string().optional() }))
    .query(async ({ input }) => {
      const { userId, userHandle } = input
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
    .input(z.object({ id: z.number(), avatar: z.string() }))
    .mutation(async ({ input, ctx }) => {
      if (!ctx.userId) throw new TRPCError({ code: "UNAUTHORIZED" })
      const result = await db.user.update({ where: { id: input.id }, data: { icon: input.avatar } })
      await usersIndex.partialUpdateObject({ objectID: input.id, icon: input.avatar })
      return result
    }),

  changeDisplayName: protectedProcedure
    .input(z.object({ id: z.number(), displayName: z.string() }))
    .mutation(async ({ input, ctx }) => {
      if (!ctx.userId) throw new TRPCError({ code: "UNAUTHORIZED" })
      return await db.user.update({ where: { id: input.id }, data: { displayName: input.displayName } })
    }),

  changeEmail: protectedProcedure
    .input(z.object({ id: z.number(), email: z.string() }))
    .mutation(async ({ input, ctx }) => {
      if (!ctx.userId) throw new TRPCError({ code: "UNAUTHORIZED" })
      return await db.user.update({ where: { id: input.id }, data: { email: input.email } })
    }),

  changeUserHandle: protectedProcedure
    .input(z.object({ id: z.number(), handle: z.string() }))
    .mutation(async ({ input, ctx }) => {
      if (!ctx.userId) throw new TRPCError({ code: "UNAUTHORIZED" })
      return await db.user.update({ where: { id: input.id }, data: { handle: input.handle } })
    }),

  changeUserInfo: protectedProcedure
    .input(z.object({
      id: z.number(),
      handle: z.string(),
      displayName: z.string().optional().nullable(),
      pronoun: z.string().optional().nullable(),
      aboutMe: z.string().optional().nullable(),
      website: z.string().optional().nullable(),
      icon: z.string().optional().nullable(),
      isOnboarded: z.boolean().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      if (!ctx.userId) throw new TRPCError({ code: "UNAUTHORIZED" })
      const { id, ...otherData } = input

      const result = await db.user.update({ where: { id }, data: { ...otherData } })
      await usersIndex.partialUpdateObject({ objectID: id, ...otherData, updatedAt_timestamp: Date.now() })
      return result
    }),

  changeReviewAnonimity: protectedProcedure
    .input(z.object({ userId: z.number(), articleId: z.string(), isAnonymous: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
      if (!ctx.userId) throw new TRPCError({ code: "UNAUTHORIZED" })
      const [review] = await db.$transaction([
        db.reviewAnswers.updateMany({
          where: { articleId: input.articleId, userId: input.userId },
          data: { isAnonymous: input.isAnonymous },
        }),
        db.reviewComments.updateMany({
          where: { articleId: input.articleId, userId: input.userId },
          data: { isAnonymous: input.isAnonymous },
        }),
      ])
      return review
    }),

  deleteUser: protectedProcedure
    .input(z.number())
    .mutation(async ({ input: currentUserId, ctx }) => {
      if (!ctx.userId) throw new TRPCError({ code: "UNAUTHORIZED" })
      const result = await db.user.delete({ where: { id: currentUserId } })
      await usersIndex.deleteObject(String(currentUserId))
      return result
    }),
})
