import db from "db"

/**
 * Maps review question categories to the rating fields used by the article UI.
 */
export const RATING_FIELD_BY_CATEGORY = {
  "Research Question": "ratingRQ",
  Design: "ratingDesign",
  Findings: "ratingFindings",
  Interpretation: "ratingInterpretation",
  Significance: "ratingSignificance",
} as const

export type RatingCategory = keyof typeof RATING_FIELD_BY_CATEGORY
export type RatingField = (typeof RATING_FIELD_BY_CATEGORY)[RatingCategory]

export type ArticleRatings = {
  ratingsCount: number
  ratingTotal: number | null
  ratingRQ: number | null
  ratingDesign: number | null
  ratingFindings: number | null
  ratingInterpretation: number | null
  ratingSignificance: number | null
}

export const emptyArticleRatings = (): ArticleRatings => ({
  ratingsCount: 0,
  ratingTotal: null,
  ratingRQ: null,
  ratingDesign: null,
  ratingFindings: null,
  ratingInterpretation: null,
  ratingSignificance: null,
})

const isRatingCategory = (value: string | null | undefined): value is RatingCategory =>
  !!value && value in RATING_FIELD_BY_CATEGORY

type QuestionAccumulator = { sum: number; count: number }

type ArticleAccumulator = {
  reviewers: Set<number>
  questions: Map<number, QuestionAccumulator>
}

/**
 * Computes review ratings for the given articles from the review answers.
 *
 * `ratingTotal` is the mean of the per-question averages, and each named rating
 * (e.g. `ratingRQ`) is the average for its question category. `ratingsCount` is
 * the number of distinct reviewers, which is what the UI labels "reviews".
 */
export const getArticleRatings = async (articleIds: string[]) => {
  const ratingsByArticle = new Map<string, ArticleRatings>()
  if (articleIds.length === 0) return ratingsByArticle

  const [questions, answers] = await Promise.all([
    db.reviewQuestions.findMany({
      select: { questionId: true, questionCategory: true },
    }),
    db.reviewAnswers.findMany({
      where: { articleId: { in: articleIds }, response: { not: null } },
      select: { articleId: true, questionId: true, response: true, userId: true },
    }),
  ])

  const categoryByQuestion = new Map(
    questions.map((question) => [question.questionId, question.questionCategory])
  )

  const accumulated = new Map<string, ArticleAccumulator>()

  for (const answer of answers) {
    if (answer.response === null) continue

    let article = accumulated.get(answer.articleId)
    if (!article) {
      article = { reviewers: new Set(), questions: new Map() }
      accumulated.set(answer.articleId, article)
    }

    if (answer.userId !== null) article.reviewers.add(answer.userId)

    const question = article.questions.get(answer.questionId) ?? { sum: 0, count: 0 }
    question.sum += answer.response
    question.count += 1
    article.questions.set(answer.questionId, question)
  }

  for (const [articleId, article] of accumulated) {
    const ratings = emptyArticleRatings()
    ratings.ratingsCount = article.reviewers.size

    const questionAverages: number[] = []

    for (const [questionId, question] of article.questions) {
      if (question.count === 0) continue

      const average = question.sum / question.count
      questionAverages.push(average)

      const category = categoryByQuestion.get(questionId)
      if (isRatingCategory(category)) {
        ratings[RATING_FIELD_BY_CATEGORY[category]] = average
      }
    }

    if (questionAverages.length > 0) {
      ratings.ratingTotal =
        questionAverages.reduce((sum, average) => sum + average, 0) / questionAverages.length
    }

    ratingsByArticle.set(articleId, ratings)
  }

  return ratingsByArticle
}
