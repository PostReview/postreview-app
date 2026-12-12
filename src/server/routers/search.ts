import { z } from "zod"
import { publicProcedure, router } from "src/server/trpc"
import db from "db"
import {
  ArticleRatings,
  RATING_FIELD_BY_CATEGORY,
  emptyArticleRatings,
  getArticleRatings,
} from "src/server/articleRatings"

const sortSchema = z.enum(["reviews", "score", "date"])

const scoreFieldForCategory = (category: string): keyof ArticleRatings => {
  if (category === "Overall") return "ratingTotal"
  const field = RATING_FIELD_BY_CATEGORY[category as keyof typeof RATING_FIELD_BY_CATEGORY]
  return field ?? "ratingTotal"
}

const matchesQuery = (value: string | null, query: string) =>
  !!value && value.toLowerCase().includes(query)

export const searchRouter = router({
  /**
   * The reviewed articles shown on the homepage, already filtered and sorted.
   * Replaces the Algolia replica indices that used to provide this ordering.
   */
  getRankedArticles: publicProcedure
    .input(
      z
        .object({
          category: z.string().max(100).default("Overall"),
          sort: sortSchema.default("reviews"),
          limit: z.number().int().min(1).max(200).default(100),
        })
        .default(() => ({ category: "Overall", sort: "reviews" as const, limit: 100 }))
    )
    .query(async ({ input }) => {
      const articles = await db.article.findMany({
        where: { review: { some: { response: { not: null } } } },
        select: {
          id: true,
          title: true,
          doi: true,
          authorString: true,
          publishedYear: true,
          journal: true,
          createdAt: true,
        },
      })

      const ratings = await getArticleRatings(articles.map((article) => article.id))
      const scoreField = scoreFieldForCategory(input.category)

      const ranked = articles.map((article) => ({
        ...article,
        ...(ratings.get(article.id) ?? emptyArticleRatings()),
      }))

      ranked.sort((a, b) => {
        if (input.sort === "date") {
          return b.createdAt.getTime() - a.createdAt.getTime()
        }

        if (input.sort === "score") {
          const aScore = a[scoreField]
          const bScore = b[scoreField]

          if (aScore === null && bScore !== null) return 1
          if (bScore === null && aScore !== null) return -1

          if (aScore !== null && bScore !== null) {
            const difference = bScore - aScore
            if (difference !== 0) return difference
          }

          return b.ratingsCount - a.ratingsCount
        }

        return (
          b.ratingsCount - a.ratingsCount || (b.ratingTotal ?? 0) - (a.ratingTotal ?? 0)
        )
      })

      return ranked.slice(0, input.limit)
    }),

  /**
   * Lightweight article lookup for the search box. Postgres `ILIKE` matching is
   * enough at the current scale; pg_trgm can be layered in later without
   * changing this contract.
   */
  searchArticles: publicProcedure
    .input(
      z.object({
        query: z.string().trim().max(200),
        limit: z.number().int().min(1).max(20).default(8),
      })
    )
    .query(async ({ input }) => {
      const query = input.query.toLowerCase()
      if (!query) return []

      const articles = await db.article.findMany({
        where: {
          OR: [
            { title: { contains: input.query, mode: "insensitive" } },
            { authorString: { contains: input.query, mode: "insensitive" } },
            { doi: { contains: input.query, mode: "insensitive" } },
            { journal: { contains: input.query, mode: "insensitive" } },
          ],
        },
        select: {
          id: true,
          title: true,
          doi: true,
          authorString: true,
          publishedYear: true,
          journal: true,
        },
        take: 50,
      })

      const rank = (article: (typeof articles)[number]) => {
        if (article.doi.toLowerCase() === query) return 0
        if (article.title.toLowerCase().startsWith(query)) return 1
        if (matchesQuery(article.title, query)) return 2
        if (matchesQuery(article.authorString, query)) return 3
        return 4
      }

      return articles
        .sort((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title))
        .slice(0, input.limit)
        .map((article) => ({
          kind: "article" as const,
          objectID: article.id,
          id: article.id,
          title: article.title,
          name: article.title,
          authors: article.authorString,
          doi: article.doi,
          publishedYear: article.publishedYear,
          journal: article.journal,
        }))
    }),

  searchUsers: publicProcedure
    .input(
      z.object({
        query: z.string().trim().max(200),
        limit: z.number().int().min(1).max(20).default(8),
      })
    )
    .query(async ({ input }) => {
      const query = input.query.toLowerCase()
      if (!query) return []

      const users = await db.user.findMany({
        where: {
          OR: [
            { handle: { contains: input.query, mode: "insensitive" } },
            { displayName: { contains: input.query, mode: "insensitive" } },
          ],
        },
        select: { id: true, handle: true, displayName: true, icon: true },
        take: 50,
      })

      const rank = (user: (typeof users)[number]) => {
        if (user.handle.toLowerCase() === query) return 0
        if (user.handle.toLowerCase().startsWith(query)) return 1
        if (matchesQuery(user.handle, query)) return 2
        return 3
      }

      return users
        .sort((a, b) => rank(a) - rank(b) || a.handle.localeCompare(b.handle))
        .slice(0, input.limit)
        .map((user) => ({
          kind: "user" as const,
          objectID: String(user.id),
          id: user.id,
          handle: user.handle,
          displayName: user.displayName,
          icon: user.icon,
        }))
    }),
})
