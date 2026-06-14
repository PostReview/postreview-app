import { z } from "zod"
import { TRPCError } from "@trpc/server"
import { publicProcedure, protectedProcedure, router } from "src/server/trpc"
import db from "db"
import algoliasearch from "algoliasearch"
import { updateArticleIndex } from "src/helpers/updateArticleIndex"

const client = algoliasearch(process.env.ALGOLIA_APP_ID!, process.env.ALGOLIA_API_ADMIN_KEY!)
const articlesIndex = client.initIndex(`${process.env.ALGOLIA_PREFIX}_articles`)

export const articleRouter = router({
  getArticles: publicProcedure.query(async () => {
    return await db.article.findMany({
      include: { review: { include: { question: true } } },
    })
  }),

  getArticlesWithReview: publicProcedure.query(async () => {
    return await db.article.findMany({
      include: { review: { include: { question: true } } },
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

  getArticle: publicProcedure
    .input(z.string())
    .query(async ({ input: id }) => {
      const article = await db.article.findUnique({
        where: { id },
        include: { _count: { select: { review: true } } },
      })
      if (!article) throw new Error("Article not found")
      return article
    }),

  getArticleByDoi: publicProcedure
    .input(z.string())
    .query(async ({ input: doi }) => {
      return await db.article.findFirst({ where: { doi } })
    }),

  findArticleByDoi: publicProcedure
    .input(z.string())
    .query(async ({ input: doi }) => {
      return await db.article.findUnique({ where: { doi } })
    }),

  getArticleScoresById: publicProcedure
    .input(z.object({ currentArticleId: z.string() }))
    .query(async ({ input }) => {
      return await db.reviewAnswers.groupBy({
        by: ["articleId", "questionId"],
        where: { articleId: input.currentArticleId },
        _avg: { response: true },
        _count: { response: true },
        orderBy: { questionId: "asc" },
      })
    }),

  addArticle: publicProcedure
    .input(z.object({
      title: z.string(),
      doi: z.string(),
      publishedYear: z.number().int(),
      journal: z.string().optional(),
      addedById: z.number().int().optional(),
      authorString: z.string(),
    }))
    .mutation(async ({ input }) => {
      const article = await db.article.create({ data: input })
      const addedArticle = await db.article.findFirst({ where: { doi: input.doi } })

      await articlesIndex.saveObject({
        objectID: addedArticle?.id,
        name: addedArticle?.title,
        doi: addedArticle?.doi,
        authors: addedArticle?.authorString,
        publishedYear: addedArticle?.publishedYear,
        journal: addedArticle?.journal,
        createdAt: addedArticle?.createdAt,
        createdAt_timestamp: addedArticle?.createdAt.valueOf(),
        updatedAt: addedArticle?.updatedAt,
        updatedAt_timestamp: addedArticle?.updatedAt.valueOf(),
      })

      return article
    }),

  addAuthors: publicProcedure
    .input(z.object({
      articleId: z.string(),
      authors: z.array(z.object({
        ORCID: z.string().optional(),
        family: z.string(),
        given: z.string(),
      })),
    }))
    .mutation(async ({ input }) => {
      const data = input.authors.map((author) => ({
        orcid: author?.ORCID,
        familyName: author.family,
        givenName: author.given,
        articleId: input.articleId,
      }))
      return await db.author.createMany({ data, skipDuplicates: true })
    }),

  deleteArticle: protectedProcedure
    .input(z.string())
    .mutation(async ({ input: id, ctx }) => {
      if (!ctx.userId) throw new TRPCError({ code: "UNAUTHORIZED" })
      return await db.article.delete({ where: { id } })
    }),
})
