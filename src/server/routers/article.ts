import { z } from "zod"
import { TRPCError } from "@trpc/server"
import { publicProcedure, protectedProcedure, router } from "src/server/trpc"
import { enforceRateLimit } from "src/server/rateLimit"
import { getReviewersByArticleId, redactAnonymousReviewers } from "src/server/reviewers"
import db from "db"
import algoliasearch from "algoliasearch"

const client = algoliasearch(process.env.ALGOLIA_APP_ID!, process.env.ALGOLIA_API_ADMIN_KEY!)
const articlesIndex = client.initIndex(`${process.env.ALGOLIA_PREFIX}_articles`)

const articleAuthorSchema = z.object({
  ORCID: z.string().max(64).optional(),
  family: z.string().max(255),
  given: z.string().max(255),
})

export const articleRouter = router({
  // Public listing. Reviewer identities are intentionally omitted.
  getArticles: publicProcedure.query(async () => {
    return await db.article.findMany({
      include: {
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
  }),

  // Used by the client only to know whether any reviewed article exists.
  getArticlesWithReview: publicProcedure.query(async () => {
    return await db.article.findMany({
      select: { id: true },
      where: { review: { some: {} } },
    })
  }),

  getArticlesWithScores: publicProcedure.query(async () => {
    return await db.reviewAnswers.groupBy({
      by: ["articleId", "questionId"],
      _avg: { response: true },
      orderBy: { questionId: "asc" },
    })
  }),

  getArticle: publicProcedure.input(z.string()).query(async ({ input: id }) => {
    const article = await db.article.findUnique({
      where: { id },
      include: { _count: { select: { review: true } } },
    })
    if (!article) throw new Error("Article not found")
    return article
  }),

  // Everything the article page needs in a single request. Reviewer identities
  // are redacted for anonymous reviews before leaving the server.
  getArticlePage: publicProcedure
    .input(z.object({ articleId: z.string().min(1) }))
    .query(async ({ input, ctx }) => {
      const article = await db.article.findUnique({
        where: { id: input.articleId },
        include: { _count: { select: { review: true } } },
      })
      if (!article) throw new TRPCError({ code: "NOT_FOUND" })

      const [users, questionCategories, articleScores] = await Promise.all([
        getReviewersByArticleId(article.id),
        db.reviewQuestions.findMany(),
        db.reviewAnswers.groupBy({
          by: ["articleId", "questionId"],
          where: { articleId: article.id },
          _avg: { response: true },
          _count: { response: true },
          orderBy: { questionId: "asc" },
        }),
      ])

      return {
        article,
        usersWithReview: redactAnonymousReviewers(users, ctx.userId),
        questionCategories,
        articleScores,
        // Derived from the same rows used for the reviewer list, so no extra query.
        hasUserSubmittedReview: ctx.userId !== null && users.some((user) => user.id === ctx.userId),
      }
    }),

  getArticleByDoi: publicProcedure.input(z.string()).query(async ({ input: doi }) => {
    return await db.article.findFirst({ where: { doi } })
  }),

  findArticleByDoi: publicProcedure.input(z.string()).query(async ({ input: doi }) => {
    return await db.article.findUnique({ where: { doi } })
  }),

  addArticle: publicProcedure
    .input(
      z.object({
        title: z.string().trim().min(1).max(1000),
        doi: z.string().trim().min(1).max(255),
        publishedYear: z.number().int().min(0).max(9999),
        journal: z.string().trim().max(255).optional(),
        authorString: z.string().trim().max(5000),
      })
    )
    .mutation(async ({ input, ctx }) => {
      enforceRateLimit({
        key: `add-article:${ctx.ip ?? "unknown"}`,
        limit: 30,
        windowMs: 60 * 60 * 1000,
      })

      const existing = await db.article.findUnique({ where: { doi: input.doi } })
      if (existing) return existing

      const article = await db.article.create({
        // `addedById` is derived from the session, never trusted from the client.
        data: { ...input, addedById: ctx.userId ?? undefined },
      })

      await articlesIndex.saveObject({
        objectID: article.id,
        name: article.title,
        doi: article.doi,
        authors: article.authorString,
        publishedYear: article.publishedYear,
        journal: article.journal,
        createdAt: article.createdAt,
        createdAt_timestamp: article.createdAt.valueOf(),
        updatedAt: article.updatedAt,
        updatedAt_timestamp: article.updatedAt.valueOf(),
      })

      return article
    }),

  addAuthors: protectedProcedure
    .input(
      z.object({
        articleId: z.string(),
        authors: z.array(articleAuthorSchema).min(1).max(500),
      })
    )
    .mutation(async ({ input }) => {
      const data = input.authors.map((author) => ({
        orcid: author.ORCID,
        familyName: author.family,
        givenName: author.given,
        articleId: input.articleId,
      }))
      return await db.author.createMany({ data, skipDuplicates: true })
    }),

  deleteArticle: protectedProcedure.input(z.string()).mutation(async ({ input: id, ctx }) => {
    const article = await db.article.findUnique({ where: { id } })
    if (!article) throw new TRPCError({ code: "NOT_FOUND" })

    const isOwner = article.addedById !== null && article.addedById === ctx.userId
    const isAdmin = ctx.session.user.role === "ADMIN"
    if (!isOwner && !isAdmin) {
      throw new TRPCError({ code: "FORBIDDEN" })
    }

    const deleted = await db.article.delete({ where: { id } })
    await articlesIndex.deleteObject(id)
    return deleted
  }),
})
