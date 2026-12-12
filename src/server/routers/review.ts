import { z } from "zod"
import { TRPCError } from "@trpc/server"
import { publicProcedure, protectedProcedure, router } from "src/server/trpc"
import db from "db"
import { updateArticleIndex } from "src/helpers/updateArticleIndex"

export const reviewRouter = router({
  getReviewAnswers: publicProcedure
    .input(z.object({ currentArticleId: z.string() }))
    .query(async ({ input }) => {
      return await db.user.findMany({
        where: { review: { every: { articleId: input.currentArticleId } } },
        select: {
          id: true,
          handle: true,
          displayName: true,
          icon: true,
          review: { include: { question: true } },
        },
      })
    }),

  getReviewAnswersByArticleAndUserIds: publicProcedure
    .input(z.object({ currentArticleId: z.string(), currentUserId: z.number() }))
    .query(async ({ input }) => {
      return await db.reviewAnswers.findMany({
        where: { userId: input.currentUserId, articleId: input.currentArticleId },
      })
    }),

  getReviewAnswersByUserId: publicProcedure
    .input(z.object({ currentUserId: z.number(), includeAnonymous: z.boolean().default(false) }))
    .query(async ({ input }) => {
      if (input.includeAnonymous) {
        return await db.article.findMany({
          where: { review: { some: { userId: input.currentUserId } } },
          include: {
            review: { where: { userId: input.currentUserId }, include: { question: true } },
            reviewComment: { where: { userId: input.currentUserId } },
          },
        })
      }
      return await db.article.findMany({
        where: { review: { some: { userId: input.currentUserId, isAnonymous: false } } },
        include: {
          review: { where: { userId: input.currentUserId }, include: { question: true } },
          reviewComment: { where: { userId: input.currentUserId } },
        },
      })
    }),

  getReviewCommentByArticleAndUserIds: publicProcedure
    .input(z.object({ currentUserId: z.number(), currentArticleId: z.string() }))
    .query(async ({ input }) => {
      return await db.reviewComments.findFirst({
        where: { articleId: input.currentArticleId, userId: input.currentUserId },
        select: { comment: true },
      })
    }),

  getReviewQuestions: publicProcedure.query(async () => {
    return await db.reviewQuestions.findMany()
  }),

  getQuestionCategories: publicProcedure.query(async () => {
    return await db.reviewQuestions.findMany()
  }),

  getUsersWithReviewsByArticleId: publicProcedure
    .input(z.object({ currentArticleId: z.string() }))
    .query(async ({ input }) => {
      return await db.user.findMany({
        where: { review: { some: { articleId: input.currentArticleId } } },
        select: {
          id: true,
          handle: true,
          displayName: true,
          icon: true,
          review: { where: { articleId: input.currentArticleId }, include: { question: true } },
          reviewComments: { where: { articleId: input.currentArticleId } },
        },
      })
    }),

  hasUserSubmittedReview: publicProcedure
    .input(z.object({ userId: z.number().nullable(), articleId: z.string() }))
    .query(async ({ input }) => {
      if (!input.userId) return false
      const result = await db.reviewAnswers.findFirst({
        where: { userId: input.userId, articleId: input.articleId },
      })
      return !!result
    }),

  addReview: protectedProcedure
    .input(z.array(z.object({
      userId: z.number(),
      articleId: z.string(),
      questionId: z.number(),
      response: z.number().nullable(),
      isAnonymous: z.boolean(),
    })))
    .mutation(async ({ input: data, ctx }) => {
      if (!ctx.userId) throw new TRPCError({ code: "UNAUTHORIZED" })

      const review = await db.$transaction(
        data.map((latest) =>
          db.reviewAnswers.upsert({
            where: { articleId_questionId_userId: { articleId: latest.articleId, questionId: latest.questionId, userId: latest.userId } },
            update: { response: latest.response, isAnonymous: latest.isAnonymous },
            create: { ...latest },
          })
        )
      )

      await db.reviewAnswers.deleteMany({ where: { response: null } })
      await updateArticleIndex(data[0]?.articleId)
      return review
    }),

  addReviewComment: protectedProcedure
    .input(z.object({
      userId: z.number(),
      articleId: z.string(),
      isAnonymous: z.boolean(),
      comment: z.string(),
    }))
    .mutation(async ({ input: data, ctx }) => {
      if (!ctx.userId) throw new TRPCError({ code: "UNAUTHORIZED" })
      return await db.reviewComments.upsert({
        where: { userId_articleId: { articleId: data.articleId, userId: data.userId } },
        update: { comment: data.comment, isAnonymous: data.isAnonymous },
        create: { ...data },
      })
    }),

  deleteReview: protectedProcedure
    .input(z.string())
    .mutation(async ({ input: currentArticleId, ctx }) => {
      if (!ctx.userId) throw new TRPCError({ code: "UNAUTHORIZED" })
      const [review] = await db.$transaction([
        db.reviewAnswers.deleteMany({
          where: { articleId: currentArticleId, userId: ctx.userId },
        }),
        db.reviewComments.deleteMany({
          where: { articleId: currentArticleId, userId: ctx.userId },
        }),
      ])
      await updateArticleIndex(currentArticleId)
      return review
    }),
})
