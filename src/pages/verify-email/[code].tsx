import { trpc } from "src/utils/trpc";
import { useRouter } from "next/router";
import Layout from "src/core/layouts/Layout"
import { Suspense, useEffect, useState } from "react"
import Navbar from "src/core/components/Navbar"

const VerifyEmailPage = () => {
  const router = useRouter()
  const code = router.query.code as string
  const { mutateAsync: verifyEmailMutation } = trpc.auth.verifyEmail.useMutation()
  const [error, setError] = useState(false)
  const userId = parseInt(router.query.userId as string) || 0

  useEffect(() => {
    if (!code || !userId) {
      return
    }

    router.prefetch("/profile")

    verifyEmailMutation({ code, userId }).then((success) => {
      if (success) {
        router.replace("/profile")
      } else {
        setError(true)
      }
    })
  }, [code, userId, setError, verifyEmailMutation])

  return (
    <div className="flex flex-col min-h-screen bg-white dark:bg-gray-darkest">
      <Navbar />
      <main className="flex-grow flex flex-col items-center justify-center">
        <h1 className="text-2xl font-bold my-4 text-gray-darkest dark:text-white">
          Verifying email...
        </h1>

        {error && (
          <div className="flex flex-col items-center bg-gray-medium py-6 px-12 text-gray-darkest dark:text-white">
            An error happened
          </div>
        )}
      </main>
    </div>
  )
}

VerifyEmailPage.getLayout = (page) => <Layout title="Verify Email">{page}</Layout>

export default VerifyEmailPage
