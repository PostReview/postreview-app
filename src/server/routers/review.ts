import { z } from "zod"
import { publicProcedure, protectedProcedure, router } from "src/server/trpc"
import db from "db"
import { updateArticleIndex } from "src/helpers/updateArticleIndex"

type Reviewer = {
  id: number
  handle: string
  displayName: string | null
  icon: string | null
  review: { isAnonymous: boolean }[]
  reviewComments?: { isAnonymous: boolean }[]
}

type RedactedReviewer<T> = Omit<T, "id" | "handle" | "displayName" | "icon"> & {
  id: null
  handle: null
  displayName: null
  icon: null
}

/**
 * Hide the identity of reviewers who submitted an anonymous review. The author
 * of the review still sees their own identity so the "Your review" section
 * keeps working.
 */
const redactAnonymousReviewers = <T extends Reviewer>(
  users: T[],
  viewerId: number | null
): Array<T | RedactedReviewer<T>> =>
  users.map((user) => {
    const isAnonymous =
      user.review.some((review) => review.isAnonymous) ||
      user.reviewComments?.some((comment) => comment.isAnonymous)
    if (!isAnonymous || user.id === viewerId) return user
    return { ...user, id: null, handle: null, displayName: null, icon: null } as RedactedReviewer<T>
  })

export const reviewRouter = router({
  getReviewAnswers: publicProcedure
    .input(z.object({ currentArticleId: z.string() }))
    .query(async ({ input, ctx }) => {
      const users = await db.user.findMany({
        where: { review: { every: { articleId: input.currentArticleId } } },
        select: {
          id: true,
          handle: true,
          displayName: true,
          icon: true,
          review: {
            select: {
              id: true,
              questionId: true,
              response: true,
              isAnonymous: true,
              createdAt: true,
              updatedAt: true,
              question: true,
            },
          },
        },
      })
      return redactAnonymousReviewers(users, ctx.userId)
    }),

  getReviewAnswersByArticleAndUserIds: protectedProcedure
    .input(z.object({ currentArticleId: z.string() }))
    .query(async ({ input, ctx }) => {
      return await db.reviewAnswers.findMany({
        where: { userId: ctx.userId, articleId: input.currentArticleId },
      })
    }),

  getReviewAnswersByUserId: publicProcedure
    .input(
      z.object({
        currentUserId: z.number().int(),
        includeAnonymous: z.boolean().default(false),
      })
    )
    .query(async ({ input, ctx }) => {
      // Only the owner of the reviews may include anonymous entries.
      const includeAnonymous = input.includeAnonymous && ctx.userId === input.currentUserId
      if (includeAnonymous) {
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

  getReviewCommentByArticleAndUserIds: protectedProcedure
    .input(z.object({ currentArticleId: z.string() }))
    .query(async ({ input, ctx }) => {
      return await db.reviewComments.findFirst({
        where: { articleId: input.currentArticleId, userId: ctx.userId },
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
    .query(async ({ input, ctx }) => {
      const users = await db.user.findMany({
        where: { review: { some: { articleId: input.currentArticleId } } },
        select: {
          id: true,
          handle: true,
          displayName: true,
          icon: true,
          review: {
            where: { articleId: input.currentArticleId },
            select: {
              id: true,
              questionId: true,
              response: true,
              isAnonymous: true,
              createdAt: true,
              updatedAt: true,
              question: true,
            },
          },
          reviewComments: {
            where: { articleId: input.currentArticleId },
            select: {
              id: true,
              comment: true,
              isAnonymous: true,
              createdAt: true,
              updatedAt: true,
            },
          },
        },
      })
      return redactAnonymousReviewers(users, ctx.userId)
    }),

  hasUserSubmittedReview: publicProcedure
    .input(z.object({ articleId: z.string() }))
    .query(async ({ input, ctx }) => {
      if (!ctx.userId) return false
      const result = await db.reviewAnswers.findFirst({
        where: { userId: ctx.userId, articleId: input.articleId },
      })
      return !!result
    }),

  addReview: protectedProcedure
    .input(
      z
        .array(
          z.object({
            articleId: z.string(),
            questionId: z.number().int().positive(),
            response: z.number().int().min(0).max(100).nullable(),
            isAnonymous: z.boolean(),
          })
        )
        .min(1)
        .max(100)
    )
    .mutation(async ({ input: data, ctx }) => {
      const review = await db.$transaction(
        data.map((latest) =>
          db.reviewAnswers.upsert({
            where: {
              articleId_questionId_userId: {
                articleId: latest.articleId,
                questionId: latest.questionId,
                userId: ctx.userId,
              },
            },
            update: { response: latest.response, isAnonymous: latest.isAnonymous },
            create: { ...latest, userId: ctx.userId },
          })
        )
      )

      // Remove unanswered rows for this user and article only.
      await db.reviewAnswers.deleteMany({
        where: { response: null, userId: ctx.userId, articleId: data[0]?.articleId },
      })
      await updateArticleIndex(data[0]?.articleId)
      return review
    }),

  addReviewComment: protectedProcedure
    .input(
      z.object({
        articleId: z.string(),
        isAnonymous: z.boolean(),
        comment: z.string().max(5000),
      })
    )
    .mutation(async ({ input: data, ctx }) => {
      return await db.reviewComments.upsert({
        where: { userId_articleId: { articleId: data.articleId, userId: ctx.userId } },
        update: { comment: data.comment, isAnonymous: data.isAnonymous },
        create: { ...data, userId: ctx.userId },
      })
    }),

  deleteReview: protectedProcedure
    .input(z.string())
    .mutation(async ({ input: currentArticleId, ctx }) => {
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
