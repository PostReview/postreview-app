import React from "react"
import { Review } from "./Review"

export const ReviewList = (prop) => {
  const {
    article,
    usersWithReview,
    questionCategories,
    ratingScaleMax,
    session,
    articleHasReview,
  } = prop

  const currentUserReview = usersWithReview?.find((user) => user.id == session?.user?.id)
  const currentUserHasReview = currentUserReview?.review.length
  const otherUserReview = usersWithReview?.filter((user) => user.id != session?.user?.id)

  return (
    <>
      <div id="reviews-container" className="min-w-full sm:w-96 sm:min-w-min">
        {currentUserHasReview && (
          // Show the current user's review
          <div id="your-rating-wrapper" className="mt-6 mb-6">
            <div className="m-6 border-b text-2xl text-gray-darkest dark:text-white">
              <h1>Your review</h1>
            </div>
            <div className="flex flex-col items-center">
              <Review
                key={currentUserReview?.id}
                displayName={currentUserReview?.displayName}
                handle={currentUserReview?.handle}
                reviews={currentUserReview?.review}
                userIcon={currentUserReview?.icon}
                questionCategories={questionCategories}
                comment={currentUserReview?.reviewComments[0]?.comment}
                ratingScaleMax={ratingScaleMax}
                showArticleAction={true}
                article={{ ...article, review: { ...currentUserReview?.review } }}
                articleHasReview={articleHasReview}
              />
            </div>
          </div>
        )}
        <div className="m-6 border-b text-2xl text-gray-darkest dark:text-white">
          <h1>Reviews</h1>
        </div>
        <div id="individual-review-wrapper" className="flex flex-col items-center">
          {otherUserReview?.length ? (
            otherUserReview.map((user, index) => (
              <Review
                key={user.review[0]?.id ?? index}
                displayName={user.displayName}
                handle={user.handle}
                reviews={user.review}
                userIcon={user.icon}
                questionCategories={questionCategories}
                ratingScaleMax={ratingScaleMax}
                comment={user.reviewComments[0]?.comment}
              />
            ))
          ) : (
            <div className="m-20 text-gray-darkest opacity-80 dark:text-white">
              No other reviews
            </div>
          )}
        </div>
      </div>
    </>
  )
}
