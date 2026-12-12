import Head from "next/head"
import Link from "next/link"
import { useSession } from "next-auth/react"
import { trpc } from "src/utils/trpc"
import { useRouter } from "next/router"
import Navbar from "src/core/components/Navbar"
import { ReviewList } from "src/core/components/ReviewList"
import { useEffect, useState } from "react"
import PopupReview from "src/core/components/PopupReview"
import { Dialog, DialogActions, DialogContent, DialogTitle, Snackbar } from "@mui/material"
import { Button } from "src/core/components/Button"
import Layout from "src/core/layouts/Layout"
import { ArticleSummaryScores } from "src/core/components/ArticleSummaryScores"
import { ArticleMetadata } from "src/core/components/ArticleMetadata"
import { PageLoader } from "src/core/components/PageLoader"
import { SocialMetadata } from "src/core/components/SocialMetadata"

const ArticleDetails = () => {
  // The maximum rating
  const ratingScaleMax = 5
  // Get article information
  const router = useRouter()
  const articleId = router.query.articleId as string
  const { data, isPending, isError } = trpc.article.getArticlePage.useQuery(
    { articleId },
    {
      // Wait for the router so the request never goes out with an empty id.
      enabled: router.isReady && typeof articleId === "string" && articleId.length > 0,
      staleTime: 30_000,
      // A missing article will never appear on retry.
      retry: false,
    }
  )

  const article = data?.article
  const usersWithReview = data?.usersWithReview ?? []
  const questionCategories = data?.questionCategories ?? []
  const articleScores = data?.articleScores ?? []
  const defaultUserHasReview = data?.hasUserSubmittedReview ?? false

  const [isReviewDialogOpen, setIsReviewDialogOpen] = useState(false)
  const [isConfirmDialogOpen, setIsConfirmDialogOpen] = useState(false)
  const closeConfirmDialog = () => {
    setIsConfirmDialogOpen(false)
  }

  const [isChangeMade, setIsChangeMade] = useState(false)
  const closeReviewDialog = () => {
    if (!isChangeMade) return setIsReviewDialogOpen(false)
    setIsConfirmDialogOpen(true)
  }
  const handleConfirmDiscard = () => {
    setIsConfirmDialogOpen(false)
    setIsReviewDialogOpen(false)
  }

  const { data: session } = useSession()
  const [userHasReview, setUserHasReview] = useState(defaultUserHasReview)
  useEffect(() => {
    setUserHasReview(defaultUserHasReview)
  }, [defaultUserHasReview])

  // handle darkmode
  const [isDark, setIsDark] = useState(false)
  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)")
    setIsDark(mediaQuery.matches)
  }, [])
  const smallStarColor = isDark ? "#d9d9d9" : "#737373"

  // Handle snackbar
  const [snackbarOpen, setSnackbarOpen] = useState(false)
  const openReviewDialog = () => {
    // If the user is not logged in, show a snackbar
    if (!session?.user?.id) return setSnackbarOpen(true)
    setIsReviewDialogOpen(true)
  }

  // Calculate total rating
  const totalRating = articleScores.reduce((prev, current) => {
    return prev + (current._avg.response ?? 0) / (articleScores.length || 1)
  }, 0)

  // Track if the article has a review at all
  const articleHasReview = usersWithReview.length > 0

  // Track the accordion state
  const [isAccordionOpen, setIsAccordionOpen] = useState(false)
  const toggleAccordion = () => {
    setIsAccordionOpen(!isAccordionOpen)
  }

  const pageTitle = article ? `${article.title} | PostReview` : "PostReview"

  return (
    <div className="flex min-h-screen flex-col">
      <Head>
        <title>{pageTitle}</title>
        <SocialMetadata title={pageTitle} />
      </Head>
      <main className="m-6 flex flex-grow flex-col items-center">
        {isPending ? (
          <PageLoader />
        ) : isError || !article ? (
          <div className="flex flex-col items-center py-32 text-center">
            <h1 className="text-3xl font-bold text-gray-darkest dark:text-white">
              Article not found
            </h1>
            <p className="mt-4 text-gray-medium">We couldn&apos;t find an article with that ID.</p>
            <Link
              href="/"
              className="mt-8 rounded-lg bg-black/50 px-4 py-2 text-green hover:bg-gray-darkest dark:bg-gray-medium dark:hover:bg-black/40"
            >
              Go home
            </Link>
          </div>
        ) : (
          <>
            <ArticleMetadata article={article} />
            <ArticleSummaryScores
              isAccordionOpen={isAccordionOpen}
              toggleAccordion={toggleAccordion}
              questionCategories={questionCategories}
              articleScores={articleScores}
              ratingScaleMax={ratingScaleMax}
              smallStarColor={smallStarColor}
              articleHasReview={articleHasReview}
              totalRating={totalRating}
              usersWithReview={usersWithReview}
            />
            {(!defaultUserHasReview || !articleHasReview) && (
              <div className="m-8">
                <button
                  className="rounded-lg bg-black/50 px-4 py-4 text-xl text-green hover:bg-gray-darkest dark:bg-gray-medium dark:hover:bg-black/40"
                  onClick={openReviewDialog}
                  data-splitbee-event="Add review"
                >
                  Add review
                </button>
              </div>
            )}
            {articleHasReview && (
              <ReviewList
                article={article}
                usersWithReview={usersWithReview}
                questionCategories={questionCategories}
                ratingScaleMax={ratingScaleMax}
                session={session}
                articleHasReview={articleHasReview}
              />
            )}
            <Dialog open={isReviewDialogOpen} onClose={closeReviewDialog}>
              <PopupReview
                article={article}
                handleClose={closeReviewDialog}
                setUserHasReview={setUserHasReview}
                userHasReview={userHasReview}
                setIsChangeMade={setIsChangeMade}
                session={session}
                articleHasReview={articleHasReview}
              />
            </Dialog>
            <Dialog open={isConfirmDialogOpen} onClose={closeConfirmDialog}>
              <DialogTitle>Are you sure?</DialogTitle>
              <DialogContent>Your changes will not be saved</DialogContent>
              <DialogActions>
                <Button type="cancel" onClick={closeConfirmDialog}>
                  Cancel
                </Button>
                <Button type="error" onClick={handleConfirmDiscard}>
                  Discard
                </Button>
              </DialogActions>
            </Dialog>
            <Snackbar
              anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
              open={snackbarOpen}
              onClose={() => setSnackbarOpen(false)}
              message={
                <div className="flex flex-row items-center text-xl">
                  <div className="flex-shrink">You need an account to add a review</div>
                  <div className="ml-1 flex-none px-4 text-2xl text-green underline">
                    <Link href={`/signup?articleId=${articleId}`}>Sign up</Link>
                  </div>
                </div>
              }
            />
          </>
        )}
      </main>
    </div>
  )
}

const ArticlePage = () => {
  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-gray-darkest">
      <Navbar />
      <ArticleDetails />
    </div>
  )
}

ArticlePage.getLayout = (page) => <Layout>{page}</Layout>

export default ArticlePage
