import db from "db"
import algoliasearch from "algoliasearch"
import getArticleScoresById from "src/queries/getArticleScoresById"
import getUsersWithReviewsByArticleId from "src/queries/getUsersWithReviewsByArticleId"

const client = algoliasearch(process.env.ALGOLIA_APP_ID!, process.env.ALGOLIA_API_ADMIN_KEY!)
const index = client.initIndex(`${process.env.ALGOLIA_PREFIX}_articles`)

export const updateArticleIndex = async (articleId) => {
  const articleScores = await getArticleScoresById({ currentArticleId: articleId })
  const totalRating = articleScores.reduce((prev, current) => {
    return prev + current._avg.response! / articleScores.length
  }, 0)

  const addedArticle = await db.article.findFirst({
    where: {
      id: articleId,
    },
  })

  const usersWithReview = await getUsersWithReviewsByArticleId({
    currentArticleId: addedArticle?.id,
  })
  const ratingsCount = usersWithReview.length

  await index.partialUpdateObject({
    objectID: addedArticle?.id,
    ratingsCount: ratingsCount,
    ratingTotal: totalRating,
    ratingRQ: articleScores.find((item) => item.questionId == 1)?._avg.response,
    ratingDesign: articleScores.find((item) => item.questionId == 2)?._avg.response,
    ratingFindings: articleScores.find((item) => item.questionId == 3)?._avg.response,
    ratingInterpretation: articleScores.find((item) => item.questionId == 4)?._avg.response,
    ratingSignificance: articleScores.find((item) => item.questionId == 5)?._avg.response,
  })
}
