import Head from "next/head";
import Link from "next/link";
import Image from "next/image";
import { useSession } from "next-auth/react";
import { trpc } from "src/utils/trpc";
import { useRouter } from "next/router";
import Navbar from "src/core/components/Navbar"
import { MyReviewsTable } from "src/core/components/MyReviewsTable"
import { ProfileBgImage } from "src/core/components/ProfileBgImage"
import { ProfileInfo } from "src/core/components/ProfileInfo"
import noReviewPhoto from "public/no-review-photo.png"
import Layout from "src/core/layouts/Layout"
import { SocialMetadata } from "src/core/components/SocialMetadata"
import { Button } from "src/core/components/Button"

const PublicProfileDetails = () => {
  const router = useRouter()
  const userHandle = router.query.handle as string
  const { data: userInfo } = trpc.user.getUserInfo.useQuery({ userHandle })
  const userId = userInfo?.id
  const { data: defaultArticlesWithReview } = trpc.review.getReviewAnswersByUserId.useQuery(
    { currentUserId: userId!, includeAnonymous: false },
    { enabled: !!userId }
  )
  const { data: session } = useSession()

  const pageTitle = `${
    userInfo?.displayName ? userInfo?.displayName : userInfo?.handle
  } | PostReview`

  return (
    <>
      <Head>
        <title>{pageTitle}</title>
        <SocialMetadata title={pageTitle} />
      </Head>
      <main className="flex flex-col items-center min-h-screen bg-white dark:bg-black/60 relative text-gray-darkest dark:text-white">
        <ProfileBgImage />
        <ProfileInfo userInfo={userInfo} showEditButton={false} />

        <div id="my-reviews-container" className="mx-4 mt-8 max-w-5xl">
          <h1 className="mx-2 text-2xl font-semibold text-gray-darkest dark:text-white">Reviews</h1>
          <div className="text-gray-darkest dark:text-white w-96 sm:w-[40rem]">
            {(defaultArticlesWithReview?.length ?? 0) === 0 && (
              <div
                className="m-6 p-4 border-gray-medium
    flex flex-col w-96 sm:w-[40rem] h-32 justify-center"
              >
                <div className="flex flex-col items-center">
                  <div
                    id="rate-paper-container"
                    className="font-semibold text-gray-darkest dark:text-white"
                  >
                    <Image
                      src={noReviewPhoto}
                      alt="A silhouette of a bear sleeping"
                      width={140}
                      height={120}
                      sizes="140px"
                    />
                  </div>
                  <span className="font-semibold">It is very quiet in here.</span>
                </div>
              </div>
            )}

            <MyReviewsTable
              articleWithReview={defaultArticlesWithReview ?? []}
              currentUser={userInfo}
              publicProfile
            />
          </div>
        </div>
        {session?.user?.id === userInfo?.id && (
          <div className="absolute left-0 m-2">
            <Button
              id="public-view-container"
              className="m-2 font-semibold underline hover:cursor-pointer hover:text-gray-darkest text-gray-medium"
            >
              <Link href={`/profile`}>&larr; Back to your own view</Link>
            </Button>
          </div>
        )}
      </main>
    </>
  )
}

const PublicProfilePage = () => {
  return (
    <div className="flex flex-col min-h-screen">
      <Navbar />
      <PublicProfileDetails />
    </div>
  )
}

PublicProfilePage.getLayout = (page) => <Layout>{page}</Layout>

export default PublicProfilePage
