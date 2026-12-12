import Head from "next/head";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/router";
import { trpc } from "src/utils/trpc";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material"
import { Box } from "@mui/system"
import Navbar from "src/core/components/Navbar"
import { useCurrentUser } from "src/core/hooks/useCurrentUser"
import { Suspense, useEffect, useState } from "react"
import { MyReviewsTable } from "src/core/components/MyReviewsTable"
import { MyReviewsEmptyState } from "src/core/components/MyReviewsEmptyState"
import { Button } from "src/core/components/Button"
import Layout from "src/core/layouts/Layout"
import { ProfileEditDialog } from "src/core/components/ProfileEditDialog"
import { ProfileBgImage } from "src/core/components/ProfileBgImage"
import { ProfileInfo } from "src/core/components/ProfileInfo"
import { SocialMetadata } from "src/core/components/SocialMetadata"

const Profile = () => {
  const router = useRouter()

  // User-related variables
  const currentUser = useCurrentUser()
  const [userInfo, setUserInfo] = useState(currentUser)

  // Article-related variables
  const userId = currentUser?.id
  const { data: defaultMyArticlesWithReview } = trpc.review.getReviewAnswersByUserId.useQuery(
    { currentUserId: userId!, includeAnonymous: true },
    { enabled: !!userId }
  )
  const [myArticlesWithReview, setMyArticlesWithReview] = useState(defaultMyArticlesWithReview)

  // Keep the local copies in sync once the queries resolve
  useEffect(() => {
    if (currentUser) setUserInfo(currentUser)
  }, [currentUser])

  useEffect(() => {
    if (defaultMyArticlesWithReview) setMyArticlesWithReview(defaultMyArticlesWithReview)
  }, [defaultMyArticlesWithReview])

  // Account-related variables
  const { mutateAsync: resendVerificationMutation } = trpc.auth.resendVerification.useMutation()
  const { mutateAsync: deleteUserMutation } = trpc.user.deleteUser.useMutation()
  const [verificationSent, setVerificationSent] = useState(false)
  const [isDeactivateAccountDialogOpen, setIsDeactivateAccountDialogOpen] = useState(false)
  const handleDeleteUser = async () => {
    if (!currentUser?.id) return
    await deleteUserMutation(currentUser.id)
    await signOut()
    router.push("/")
  }

  // Redirect when not logged in
  const { data: session, status } = useSession()
  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login")
    }
  }, [status, router])

  // Track the modal for editing the profile
  const [open, setOpen] = useState(false)

  return (
    <main className="flex flex-col items-center min-h-screen bg-white dark:bg-black/60 relative text-gray-darkest dark:text-white">
      <div id="verify-email-container" className="absolute self-center">
        {!currentUser?.emailIsVerified && (
          <div className="flex flex-row max-w-sm items-center justify-evenly text-sm rounded-md px-2 mt-3 border-2 border-white-medium text-white">
            {!verificationSent && (
              <span className="mr-1 text-gray-light">Your email is not verified</span>
            )}{" "}
            {verificationSent ? (
              <span className="underline text-green-dark">
                Verification sent! Please check your mailbox.
              </span>
            ) : (
              <button
                className=" text-green rounded-md px-2 py-1 my-3 bg-gray-medium dark:bg-gray-medium hover:bg-gray-darkest dark:hover:bg-black/50"
                onClick={() =>
                  resendVerificationMutation()
                    .then(() => {
                      setVerificationSent(true)
                    })
                    .catch((error) => {
                      alert(error)
                    })
                }
              >
                Resend verification
              </button>
            )}
          </div>
        )}
      </div>
      <ProfileBgImage />
      <ProfileInfo
        userInfo={userInfo}
        setUserInfo={setUserInfo}
        open={open}
        setOpen={setOpen}
        showEditButton={true}
      />
      <div id="my-reviews-container" className="mx-4 mt-8 max-w-5xl">
        <h1 className=" mx-2 text-2xl font-semibold text-gray-darkest dark:text-white">Reviews</h1>
        <div className=" text-gray-darkest dark:text-white w-96 sm:w-[40rem]">
          {myArticlesWithReview?.length === 0 && <MyReviewsEmptyState />}
          <MyReviewsTable articleWithReview={myArticlesWithReview} currentUser={currentUser} />
        </div>
      </div>
      <div className="mx-auto flex flex-row">
        <Button
          id="public-view-container"
          className="m-2 font-semibold underline text-md hover:cursor-pointer text-green-dark dark:text-green hover:text-green dark:hover:text-green-dark"
        >
          <Link href={`profiles/${currentUser?.handle}`}>Public profile view</Link>
        </Button>
        <Button
          id="delete-account"
          className="m-2 font-semibold underline hover:cursor-pointer hover:text-gray-darkest text-gray-medium"
          onClick={() => setIsDeactivateAccountDialogOpen(true)}
          color="error"
          data-splitbee-event={"Deactivate opened"}
        >
          Deactivate your account
        </Button>
        <Box>
          <Dialog
            open={isDeactivateAccountDialogOpen}
            onClose={() => setIsDeactivateAccountDialogOpen(false)}
          >
            <DialogTitle id="deactivate-account">{"Deactivating Your Account"}</DialogTitle>
            <DialogContent>
              We&apos;re sorry to see you go! We will delete your information and the review that
              you posted.
            </DialogContent>
            <DialogActions>
              <Button
                type="cancel"
                onClick={() => setIsDeactivateAccountDialogOpen(false)}
                data-splitbee-event={"Deactivate canceled"}
              >
                Cancel
              </Button>
              <Button
                type="error"
                onClick={handleDeleteUser}
                data-splitbee-event={"Deactivate completed"}
              >
                Deactivate
              </Button>
            </DialogActions>
          </Dialog>
        </Box>
        <ProfileEditDialog
          open={open}
          setOpen={setOpen}
          userInfo={userInfo}
          setUserInfo={setUserInfo}
        />
      </div>
    </main>
  )
}

const ProfilePage = () => {
  return (
    <div className="flex flex-col min-h-screen">
      <Head>
        <SocialMetadata />
      </Head>
      <Navbar />
      <Profile />
    </div>
  )
}
ProfilePage.getLayout = (page) => <Layout title="Profile | PostReview">{page}</Layout>

export default ProfilePage
