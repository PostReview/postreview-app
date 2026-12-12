import db from "db"
import algoliasearch from "algoliasearch"

const client = algoliasearch(process.env.ALGOLIA_APP_ID!, process.env.ALGOLIA_API_ADMIN_KEY!)
const index = client.initIndex(`${process.env.ALGOLIA_PREFIX}_articles`)

export const updateArticleIndex = async (articleId) => {
  try {
    const articleScores = await db.reviewAnswers.groupBy({
      by: ["questionId"],
      where: { articleId },
      _avg: { response: true },
    })
    const totalRating = articleScores.reduce((prev, current) => {
      return prev + current._avg.response! / articleScores.length
    }, 0)

    const addedArticle = await db.article.findFirst({
      where: { id: articleId },
    })

    const ratingsCount = await db.reviewAnswers.count({
      where: { articleId },
    })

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
  } catch (error) {
    // Search indexing is a secondary concern; never fail the user action for it
    console.error("Failed to update the Algolia article index", error)
  }
}
