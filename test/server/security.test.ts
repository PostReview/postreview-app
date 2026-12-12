/** @jest-environment node */

jest.mock("db", () => ({
  __esModule: true,
  default: {
    user: {
      update: jest.fn(),
      delete: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
    },
    reviewAnswers: {
      upsert: jest.fn(),
      deleteMany: jest.fn(),
      updateMany: jest.fn(),
      groupBy: jest.fn(),
    },
    reviewComments: {
      upsert: jest.fn(),
      deleteMany: jest.fn(),
      updateMany: jest.fn(),
    },
    reviewQuestions: {
      findMany: jest.fn(),
    },
    article: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
    token: {
      deleteMany: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      delete: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}))

jest.mock("algoliasearch", () => ({
  __esModule: true,
  default: jest.fn(() => ({
    initIndex: jest.fn(() => ({
      saveObject: jest.fn().mockResolvedValue({}),
      partialUpdateObject: jest.fn().mockResolvedValue({}),
      deleteObject: jest.fn().mockResolvedValue({}),
    })),
  })),
}))

jest.mock("src/helpers/updateArticleIndex", () => ({
  updateArticleIndex: jest.fn().mockResolvedValue(undefined),
}))

import db from "db"
import { userRouter } from "src/server/routers/user"
import { reviewRouter } from "src/server/routers/review"
import { articleRouter } from "src/server/routers/article"
import { checkRateLimit } from "src/server/rateLimit"

const mockDb = db as unknown as {
  user: {
    update: jest.Mock
    delete: jest.Mock
    findMany: jest.Mock
    findFirst: jest.Mock
    findUnique: jest.Mock
  }
  reviewAnswers: {
    upsert: jest.Mock
    deleteMany: jest.Mock
    updateMany: jest.Mock
    groupBy: jest.Mock
  }
  reviewComments: { upsert: jest.Mock; deleteMany: jest.Mock; updateMany: jest.Mock }
  reviewQuestions: { findMany: jest.Mock }
  article: {
    findMany: jest.Mock
    findUnique: jest.Mock
    create: jest.Mock
    delete: jest.Mock
  }
  $transaction: jest.Mock
}

const makeContext = (userId: number, role: "USER" | "ADMIN" = "USER") =>
  ({
    db: mockDb,
    session: { user: { id: userId, role } },
    userId,
    ip: "127.0.0.1",
  } as any)

beforeEach(() => {
  jest.clearAllMocks()
})

describe("user router ownership", () => {
  it("returns null for the current user when the request is anonymous", async () => {
    const caller = userRouter.createCaller({
      ...makeContext(1),
      session: null,
      userId: null,
    })

    await expect(caller.getCurrentUser()).resolves.toBeNull()
    expect(mockDb.user.findFirst).not.toHaveBeenCalled()
  })

  it("updates the session user even when the client supplies another id", async () => {
    mockDb.user.update.mockResolvedValue({ id: 1 })

    const caller = userRouter.createCaller(makeContext(1))
    await caller.changeUserInfo({ handle: "new-handle", id: 999 } as any)

    expect(mockDb.user.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { handle: "new-handle" },
    })
  })

  it("deletes the session user only", async () => {
    mockDb.user.delete.mockResolvedValue({ id: 1 })

    const caller = userRouter.createCaller(makeContext(1))
    await caller.deleteUser()

    expect(mockDb.user.delete).toHaveBeenCalledWith({ where: { id: 1 } })
  })

  it("changes review anonymity for the session user only", async () => {
    mockDb.$transaction.mockResolvedValue([{ count: 1 }, { count: 1 }])

    const caller = userRouter.createCaller(makeContext(1))
    await caller.changeReviewAnonimity({ articleId: "article-1", isAnonymous: true } as any)

    expect(mockDb.reviewAnswers.updateMany).toHaveBeenCalledWith({
      where: { articleId: "article-1", userId: 1 },
      data: { isAnonymous: true },
    })
    expect(mockDb.reviewComments.updateMany).toHaveBeenCalledWith({
      where: { articleId: "article-1", userId: 1 },
      data: { isAnonymous: true },
    })
  })
})

describe("review router ownership and privacy", () => {
  it("ignores a client-supplied userId when submitting a review", async () => {
    mockDb.$transaction.mockImplementation((operations: Promise<unknown>[]) =>
      Promise.all(operations)
    )
    mockDb.reviewAnswers.upsert.mockImplementation(({ create }: any) => Promise.resolve(create))
    mockDb.reviewAnswers.deleteMany.mockResolvedValue({ count: 0 })

    const caller = reviewRouter.createCaller(makeContext(1))
    await caller.addReview([
      {
        userId: 999,
        articleId: "article-1",
        questionId: 1,
        response: 5,
        isAnonymous: false,
      } as any,
    ])

    expect(mockDb.reviewAnswers.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          articleId_questionId_userId: {
            articleId: "article-1",
            questionId: 1,
            userId: 1,
          },
        },
        create: expect.objectContaining({ userId: 1 }),
      })
    )
  })

  it("does not include anonymous reviews when viewing another user", async () => {
    mockDb.article.findMany.mockResolvedValue([])

    const caller = reviewRouter.createCaller(makeContext(1))
    await caller.getReviewAnswersByUserId({ currentUserId: 2, includeAnonymous: true })

    expect(mockDb.article.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { review: { some: { userId: 2, isAnonymous: false } } },
      })
    )
  })

  it("includes anonymous reviews for the owner", async () => {
    mockDb.article.findMany.mockResolvedValue([])

    const caller = reviewRouter.createCaller(makeContext(2))
    await caller.getReviewAnswersByUserId({ currentUserId: 2, includeAnonymous: true })

    expect(mockDb.article.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { review: { some: { userId: 2 } } },
      })
    )
  })

  it("redacts identities of anonymous reviewers but not the viewer's own", async () => {
    mockDb.user.findMany.mockResolvedValue([
      {
        id: 2,
        handle: "anonymous-user",
        displayName: "Anonymous User",
        icon: "icon-2",
        review: [{ isAnonymous: true }],
        reviewComments: [],
      },
      {
        id: 1,
        handle: "viewer",
        displayName: "Viewer",
        icon: "icon-1",
        review: [{ isAnonymous: true }],
        reviewComments: [],
      },
    ])

    const caller = reviewRouter.createCaller(makeContext(1))
    const [anonymous, viewer] = await caller.getUsersWithReviewsByArticleId({
      currentArticleId: "article-1",
    })

    expect(anonymous).toMatchObject({ id: null, handle: null, displayName: null, icon: null })
    expect(viewer).toMatchObject({ id: 1, handle: "viewer", displayName: "Viewer" })
  })

  it("does not select reviewer ids inside anonymous review rows", async () => {
    mockDb.user.findMany.mockResolvedValue([])

    const caller = reviewRouter.createCaller(makeContext(1))
    await caller.getUsersWithReviewsByArticleId({ currentArticleId: "article-1" })

    const query = mockDb.user.findMany.mock.calls[0][0]
    expect(query.select.review.select.userId).toBeUndefined()
    expect(query.select.reviewComments.select.userId).toBeUndefined()
  })

  it("ignores a client-supplied userId when submitting a comment", async () => {
    mockDb.reviewComments.upsert.mockImplementation(({ create }: any) => Promise.resolve(create))

    const caller = reviewRouter.createCaller(makeContext(1))
    await caller.addReviewComment({
      userId: 999,
      articleId: "article-1",
      isAnonymous: false,
      comment: "hello",
    } as any)

    expect(mockDb.reviewComments.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId_articleId: { articleId: "article-1", userId: 1 } },
        create: expect.objectContaining({ userId: 1 }),
      })
    )
  })
})

describe("article router ownership", () => {
  it("derives addedById from the session when adding an article", async () => {
    mockDb.article.findUnique.mockResolvedValue(null)
    mockDb.article.create.mockImplementation(({ data }: any) =>
      Promise.resolve({
        id: "article-1",
        ...data,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    )

    const caller = articleRouter.createCaller(makeContext(7))
    await caller.addArticle({
      title: "A paper",
      doi: "10.1000/example",
      publishedYear: 2024,
      authorString: "Doe, J.",
    })

    expect(mockDb.article.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ addedById: 7 }),
    })
  })

  it("rejects deleting an article owned by another user", async () => {
    mockDb.article.findUnique.mockResolvedValue({ id: "article-1", addedById: 2 })

    const caller = articleRouter.createCaller(makeContext(1))
    await expect(caller.deleteArticle("article-1")).rejects.toMatchObject({ code: "FORBIDDEN" })
    expect(mockDb.article.delete).not.toHaveBeenCalled()
  })

  it("allows the owner to delete their own article", async () => {
    mockDb.article.findUnique.mockResolvedValue({ id: "article-1", addedById: 1 })
    mockDb.article.delete.mockResolvedValue({ id: "article-1" })

    const caller = articleRouter.createCaller(makeContext(1))
    await caller.deleteArticle("article-1")
    expect(mockDb.article.delete).toHaveBeenCalledWith({ where: { id: "article-1" } })
  })
})

describe("article page query", () => {
  it("returns the article, reviewers, questions, and scores in one query", async () => {
    mockDb.article.findUnique.mockResolvedValue({ id: "article-1", title: "A paper" })
    mockDb.user.findMany.mockResolvedValue([
      {
        id: 2,
        handle: "anonymous-user",
        displayName: "Anonymous User",
        icon: null,
        review: [{ isAnonymous: true }],
        reviewComments: [],
      },
      {
        id: 1,
        handle: "viewer",
        displayName: "Viewer",
        icon: null,
        review: [{ isAnonymous: true }],
        reviewComments: [],
      },
    ])
    mockDb.reviewQuestions.findMany.mockResolvedValue([
      { questionId: 1, questionCategory: "Design" },
    ])
    mockDb.reviewAnswers.groupBy.mockResolvedValue([
      { articleId: "article-1", questionId: 1, _avg: { response: 4 }, _count: { response: 1 } },
    ])

    const caller = articleRouter.createCaller(makeContext(1))
    const result = await caller.getArticlePage({ articleId: "article-1" })

    expect(result.article).toMatchObject({ id: "article-1" })
    expect(result.usersWithReview[0]).toMatchObject({
      id: null,
      handle: null,
      displayName: null,
      icon: null,
    })
    expect(result.usersWithReview[1]).toMatchObject({ id: 1, handle: "viewer" })
    expect(result.questionCategories).toHaveLength(1)
    expect(result.articleScores).toHaveLength(1)
    expect(result.hasUserSubmittedReview).toBe(true)
  })

  it("throws NOT_FOUND without loading the rest of the page", async () => {
    mockDb.article.findUnique.mockResolvedValue(null)

    const caller = articleRouter.createCaller(makeContext(1))
    await expect(caller.getArticlePage({ articleId: "missing" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    })
    expect(mockDb.user.findMany).not.toHaveBeenCalled()
  })
})

describe("rate limiter", () => {
  it("blocks requests once the window limit is exceeded", () => {
    const key = `rate-limit-test-${Math.random()}`
    const options = { key, limit: 2, windowMs: 1_000 }

    expect(checkRateLimit(options).allowed).toBe(true)
    expect(checkRateLimit(options).allowed).toBe(true)
    expect(checkRateLimit(options).allowed).toBe(false)
  })

  it("allows requests again after the window resets", () => {
    const key = `rate-limit-reset-${Math.random()}`
    const now = Date.now()
    const options = { key, limit: 1, windowMs: 1_000 }

    expect(checkRateLimit(options).allowed).toBe(true)
    expect(checkRateLimit(options).allowed).toBe(false)

    const nowSpy = jest.spyOn(Date, "now").mockReturnValue(now + 2_000)
    expect(checkRateLimit(options).allowed).toBe(true)
    nowSpy.mockRestore()
  })
})
