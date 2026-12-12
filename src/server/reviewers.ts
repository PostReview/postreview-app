import db from "db"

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
 * Reviewers for an article, including only their review rows for that article.
 * Keep this select in sync between every procedure that exposes reviewers so a
 * user id can never leak through an anonymous review row.
 */
export const getReviewersByArticleId = (articleId: string) =>
  db.user.findMany({
    where: { review: { some: { articleId } } },
    select: {
      id: true,
      handle: true,
      displayName: true,
      icon: true,
      review: {
        where: { articleId },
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
        where: { articleId },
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

/**
 * Hide the identity of reviewers who submitted an anonymous review. The author
 * of the review still sees their own identity so the "Your review" section
 * keeps working.
 */
export const redactAnonymousReviewers = <T extends Reviewer>(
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
