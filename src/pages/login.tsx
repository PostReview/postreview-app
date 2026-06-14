import Head from "next/head";
import Link from "next/link";
import Image from "next/image";
import { useSession, signIn } from "next-auth/react";
import { useRouter } from "next/router";
import Layout from "src/core/layouts/Layout"
import { Suspense, useEffect, useState } from "react"
import Navbar from "src/core/components/Navbar"
import { Formik } from "formik"
import GoogleButton from "src/core/components/GoogleButton"
import { Button } from "src/core/components/Button"
import detectiveDarkMode from "public/detective-darkmode.png"
import detectiveLightMode from "public/detective-lightmode.png"
import { BsEye, BsEyeSlash } from "react-icons/bs"
import { SocialMetadata } from "src/core/components/SocialMetadata"

const pageTitle = "Log In | PostReview"

const LoginPage = () => {
  const { data: session, status } = useSession()
  const router = useRouter()

  useEffect(() => {
    if (status === "authenticated") {
      router.replace("/")
    }
  }, [status, router])

  const [showError, setShowError] = useState(false)
  const [isPasswordHidden, setIsPasswordHidden] = useState(true)
  const togglePasswordHidden = () => {
    setIsPasswordHidden(!isPasswordHidden)
  }

  // handle darkmode
  const [isDark, setIsDark] = useState(false)
  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)")
    setIsDark(mediaQuery.matches)
  }, [])

  return (
    <div className="flex flex-col min-h-screen bg-white dark:bg-gray-darkest">
      <Head>
        <SocialMetadata title={pageTitle} />
      </Head>
      <Navbar hideSearch={true} />
      <main className="flex-grow flex flex-col items-center justify-center">
        <div className="contrast-100 mt-6 h-60 w-full flex justify-center">
          <Image
            src={isDark ? detectiveDarkMode : detectiveLightMode}
            alt="An image of a detective looking through a magnifying glass with their left eye"
            width={180}
            height={180}
          />
        </div>
        <h1 className="text-4xl text-center font-bold my-4 text-gray-darkest dark:text-white">
          Welcome back!
        </h1>
        <div className="flex flex-col items-center py-6 px-10 bg-gray-light dark:bg-gray-dark">
          <Formik
            initialValues={{ email: "", password: "", handle: "" }}
            validate={(values) => {
              const errors = {} as any
              if (!values.email) {
                errors.email = "Required"
              } else if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(values.email)) {
                errors.email = "Invalid email address"
              }
              if (!values.password) {
                errors.password = "Required"
              } else if (values.password.length < 10) {
                errors.password = "Password should be 10 or more characters"
              }
              return errors
            }}
            onSubmit={async (values, { setSubmitting }) => {
              const result = await signIn("credentials", {
                email: values.email,
                password: values.password,
                redirect: false,
              })
              if (!result?.ok) {
                setShowError(true)
              }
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
              <form onSubmit={handleSubmit} className="flex flex-col w-full">
                {showError && (
                  <div className="bg-black/60 rounded-md text-red text-center p-2">
                    Incorrect email or password
                  </div>
                )}
                <label
                  htmlFor="email"
                  className="mt-4 font-semibold text-gray-darkest dark:text-white"
                >
                  Email
                  <span className="text-xs inline font-normal text-red">
                    {" "}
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
                <label
                  htmlFor="password"
                  className="mt-4 font-semibold text-gray-darkest dark:text-white"
                >
                  Password{" "}
                  <span className="text-xs inline font-normal text-red">
                    {errors.password && touched.password && " - " + errors.password}
                  </span>
                </label>
                <div className="relative">
                  <input
                    type={isPasswordHidden ? "password" : "text"}
                    name="password"
                    onChange={handleChange}
                    onBlur={handleBlur}
                    value={values.password}
                    className="w-80 p-2 bg-black text-white focus:outline-green/[.50]"
                  />
                  <button
                    type="button"
                    onClick={togglePasswordHidden}
                    className="text-white text-2xl absolute inline right-2 top-2"
                  >
                    {isPasswordHidden ? <BsEyeSlash /> : <BsEye />}
                  </button>
                </div>
                <div>
                  <Link href={"/forgot-password"} className="text-sm underline italic text-gray-dark dark:text-white/70">
                    Forgot your password?
                  </Link>
                </div>
                <Button
                  addstyles="my-4"
                  type="submit"
                  disabled={isSubmitting}
                  data-splitbee-event="Log in"
                >
                  Log in
                </Button>
              </form>
            )}
          </Formik>
          <div className="my-2 text-gray-darkest dark:text-white">
            Don&apos;t have an account?{" "}
            <Link href={"/signup"} className="text-sm text-center underline italic text-gray-dark dark:text-white/70">
              Sign up today
            </Link>
          </div>

          <div className="text-gray-darkest dark:text-white text-bold text-center my-4">or</div>
          <GoogleButton type="log-in" data-splitbee-event="Log in" />
        </div>
      </main>
    </div>
  );
}

LoginPage.getLayout = (page) => <Layout title={pageTitle}>{page}</Layout>

export default LoginPage
