import db from "db"

export default async function getArticle(id: string) {
  const article = await db.article.findUnique({
    where: { id: id },
    include: {
      _count: {
        select: { review: true },
      },
    },
  })
  if (!article) {
    throw new Error("Article not found")
  }
  return article
}
