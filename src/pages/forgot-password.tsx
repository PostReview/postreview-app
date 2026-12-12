import Image from "next/image";
import { trpc } from "src/utils/trpc";
import { useSession } from "next-auth/react";
import { useRouter } from "next/router";
import Layout from "src/core/layouts/Layout"
import { Suspense, useEffect, useState } from "react"
import Navbar from "src/core/components/Navbar"
import { Formik } from "formik"
import forgotPictureDarkMode from "public/forgot-picture-darkmode.png"
import forgotPictureLightMode from "public/forgot-picture-lightmode.png"

const ForgotPasswordPage = () => {
  const { data: session, status } = useSession()
  const router = useRouter()

  useEffect(() => {
    if (status === "authenticated") {
      router.replace("/")
    }
  }, [status, router])

  const { mutateAsync: forgotPasswordMutation, isSuccess } = trpc.auth.forgotPassword.useMutation()

  // handle darkmode
  const [isDark, setIsDark] = useState(false)
  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)")
    setIsDark(mediaQuery.matches)
  }, [])

  return (
    <div className="flex flex-col min-h-screen bg-white dark:bg-gray-darkest">
      <Navbar hideSearch={true} />
      <main className="flex-grow flex flex-col items-center justify-start">
        <div className="contrast-100 mt-6 h-48 w-full flex justify-center">
          <Image
            src={isDark ? forgotPictureDarkMode : forgotPictureLightMode}
            alt="A bust image of a person with three question marks on top of their head instead of hair"
            width={160}
          />
        </div>
        <h1 className="text-3xl text-center font-bold my-2 text-gray-darkest dark:text-white">
          Forgot your password?
        </h1>
        <h2 className="mb-2 text-md text-center text-gray-darkest dark:text-gray-light">
          We got your back!
        </h2>
        <div className="flex flex-col items-center py-6 px-10 bg-gray-light dark:bg-gray-dark">
          {isSuccess ? (
            <div>
              <h2 className="my-4 text-gray-darkest dark:text-white">Request Submitted</h2>
              <p className="my-4 dark:text-white">
                If your email is in our system, you will receive instructions to reset your password
                shortly.
              </p>
            </div>
          ) : (
            <Formik
              initialValues={{ email: "" }}
              validate={(values) => {
                const errors = {} as any
                if (!values.email) {
                  errors.email = "Required"
                } else if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(values.email)) {
                  errors.email = "Invalid email address"
                }
                return errors
              }}
              onSubmit={(values, { setSubmitting }) => {
                forgotPasswordMutation(values)
                setTimeout(() => {
                  setSubmitting(false)
                }, 400)
              }}
            >
              {({
                values,
                errors,
                touched,
                handleChange,
                handleBlur,
                handleSubmit,
                isSubmitting,
              }) => (
                <form onSubmit={handleSubmit} className="flex flex-col">
                  <label
                    htmlFor="email"
                    className="mt-4 font-semibold text-gray-darkest dark:text-white"
                  >
                    Email
                    <span className="text-xs inline font-normal text-red">
                      {errors.email && touched.email && " - " + errors.email}
                    </span>
                  </label>
                  <input
                    type="email"
                    name="email"
                    onChange={handleChange}
                    onBlur={handleBlur}
                    value={values.email}
                    className="p-2 w-80 bg-black text-white focus:outline-green/[.50]"
                  />
                  <div className="my-4 text-center font-semibold text-green rounded-lg bg-gray-medium dark:bg-gray-medium hover:bg-gray-darkest">
                    <button type="submit" className="mx-4 my-4" disabled={isSubmitting}>
                      Send change password instructions
                    </button>
                  </div>
                </form>
              )}
            </Formik>
          )}
        </div>
      </main>
    </div>
  );
}

ForgotPasswordPage.getLayout = (page) => <Layout title="Forgot Your Password?">{page}</Layout>

export default ForgotPasswordPage
