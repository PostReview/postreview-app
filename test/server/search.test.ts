/** @jest-environment node */

jest.mock("db", () => ({
  __esModule: true,
  default: {
    article: { findMany: jest.fn() },
    reviewAnswers: { findMany: jest.fn() },
    reviewQuestions: { findMany: jest.fn() },
    user: { findMany: jest.fn() },
  },
}))

import db from "db"
import { searchRouter } from "src/server/routers/search"

const mockDb = db as unknown as {
  article: { findMany: jest.Mock }
  reviewAnswers: { findMany: jest.Mock }
  reviewQuestions: { findMany: jest.Mock }
  user: { findMany: jest.Mock }
}

const createCaller = () => searchRouter.createCaller({} as any)

const articles = [
  {
    id: "article-a",
    title: "Alpha study",
    doi: "10.1000/alpha",
    authorString: "Doe, J.",
    publishedYear: 2024,
    journal: "Journal A",
    createdAt: new Date("2024-01-01T00:00:00Z"),
  },
  {
    id: "article-b",
    title: "Beta study",
    doi: "10.1000/beta",
    authorString: "Roe, R.",
    publishedYear: 2023,
    journal: "Journal B",
    createdAt: new Date("2024-06-01T00:00:00Z"),
  },
]

const answers = [
  { articleId: "article-a", questionId: 1, response: 5, userId: 1 },
  { articleId: "article-a", questionId: 1, response: 3, userId: 2 },
  { articleId: "article-a", questionId: 2, response: 4, userId: 1 },
  { articleId: "article-b", questionId: 1, response: 1, userId: 3 },
]

beforeEach(() => {
  jest.clearAllMocks()
  mockDb.article.findMany.mockResolvedValue(articles)
  mockDb.reviewAnswers.findMany.mockResolvedValue(answers)
  mockDb.reviewQuestions.findMany.mockResolvedValue([
    { questionId: 1, questionCategory: "Research Question" },
    { questionId: 2, questionCategory: "Design" },
  ])
})

describe("search router ranking", () => {
  it("computes per-category ratings and the total score", async () => {
    const ranked = await createCaller().getRankedArticles({ category: "Overall", sort: "reviews" })

    const [first, second] = ranked
    expect(first.id).toBe("article-a")
    expect(first.ratingsCount).toBe(2)
    expect(first.ratingRQ).toBe(4)
    expect(first.ratingDesign).toBe(4)
    expect(first.ratingTotal).toBe(4)

    expect(second.id).toBe("article-b")
    expect(second.ratingsCount).toBe(1)
    expect(second.ratingRQ).toBe(1)
    expect(second.ratingDesign).toBeNull()
  })

  it("sorts by the selected category score", async () => {
    const ranked = await createCaller().getRankedArticles({ category: "Design", sort: "score" })

    expect(ranked.map((article) => article.id)).toEqual(["article-a", "article-b"])
  })

  it("sorts by the date an article was added", async () => {
    const ranked = await createCaller().getRankedArticles({ category: "Overall", sort: "date" })

    expect(ranked.map((article) => article.id)).toEqual(["article-b", "article-a"])
  })

  it("falls back to empty ratings when no answers are returned", async () => {
    mockDb.reviewAnswers.findMany.mockResolvedValue([])

    const ranked = await createCaller().getRankedArticles({ category: "Overall", sort: "reviews" })

    expect(ranked).toHaveLength(2)
    expect(ranked[0].ratingsCount).toBe(0)
    expect(ranked[0].ratingTotal).toBeNull()
  })
})

describe("search router queries", () => {
  it("ranks an exact DOI match first", async () => {
    mockDb.article.findMany.mockResolvedValue(articles)

    const results = await createCaller().searchArticles({
      query: "10.1000/beta",
      limit: 8,
    })

    expect(results[0]).toMatchObject({
      kind: "article",
      id: "article-b",
      title: "Beta study",
      authors: "Roe, R.",
    })
  })

  it("returns an empty list for a blank query", async () => {
    const results = await createCaller().searchArticles({ query: "   ", limit: 8 })

    expect(results).toEqual([])
    expect(mockDb.article.findMany).not.toHaveBeenCalled()
  })

  it("ranks users whose handle matches first", async () => {
    mockDb.user.findMany.mockResolvedValue([
      { id: 1, handle: "someone", displayName: "Nami User", icon: null },
      { id: 2, handle: "nami", displayName: "Nami", icon: "icon" },
    ])

    const results = await createCaller().searchUsers({ query: "nami", limit: 8 })

    expect(results.map((user) => user.handle)).toEqual(["nami", "someone"])
    expect(results[0]).toMatchObject({ kind: "user", id: 2 })
  })
})
