import Head from "next/head"
import { trpc } from "src/utils/trpc"
import { useSession } from "next-auth/react"
import React, { useCallback, useEffect, useMemo, useState } from "react"
import Layout from "src/core/layouts/Layout"

// Components
import Navbar from "../core/components/Navbar"
import { HowItWorks } from "src/core/components/HowItWorks"
import ArticleList from "src/core/components/ArticleList"
import { NavDots } from "src/core/components/NavDots"
import { SocialMetadata } from "src/core/components/SocialMetadata"

const UserInfo = () => {
  const { data: session } = useSession()
  const { data: questionCategories } = trpc.review.getQuestionCategories.useQuery()
  const [questionCategory, setQuestionCategory] = useState("Overall")
  // Derive the labels from the query so they exist once it resolves. Review
  // questions can share a category, so keep the list unique.
  const searchCategories = useMemo(() => {
    const labels = (questionCategories ?? [])
      .map((question) => question.questionCategory)
      .filter((label): label is string => !!label)
    return ["Overall", ...Array.from(new Set(labels))]
  }, [questionCategories])

  const handleArrowClick = useCallback(
    (direction) => {
      if (direction === "right") {
        const nextCategoryIndex = searchCategories.indexOf(questionCategory) + 1
        // Don't fire if the next item is undefined
        if (!searchCategories[nextCategoryIndex]) return undefined
        setQuestionCategory(searchCategories[nextCategoryIndex]!)
      }
      if (direction === "left") {
        const nextCategoryIndex = searchCategories.indexOf(questionCategory) - 1
        // Don't fire if the next item is undefined
        if (!searchCategories[nextCategoryIndex]) return undefined
        setQuestionCategory(searchCategories[nextCategoryIndex]!)
      }
    },
    [questionCategory, searchCategories]
  )

  // Attach the key listener when the category list or selection changes
  useEffect(() => {
    const handleKeyEvent = (e: KeyboardEvent) => {
      if (e.isComposing) return
      if (e.key === "ArrowLeft") {
        handleArrowClick("left")
      }
      if (e.key === "ArrowRight") {
        handleArrowClick("right")
      }
    }

    window.addEventListener("keydown", handleKeyEvent, false)
    return () => window.removeEventListener("keydown", handleKeyEvent, false)
  }, [handleArrowClick])

  return (
    <div className="w-full items-center bg-black pb-32">
      <div id="header-category container" className="flex flex-col items-center">
        <div
          id="reviews-header"
          className="mt-10 mb-2 items-center text-5xl font-semibold text-gray-medium"
        >
          All Reviews
        </div>
        <div
          id="overall-reviews"
          className="flex flex-row items-center overflow-x-clip font-bold text-white hover:cursor-pointer"
        >
          <span
            className={`mr-1 ${questionCategory === "Overall" && "invisible"}`}
            onClick={() => handleArrowClick("left")}
          >
            {"<<"}
          </span>
          <div className="w-80 text-center text-4xl">{questionCategory}</div>
          <span
            className={`ml-1 ${questionCategory === searchCategories.slice(-1)[0] && "invisible"}`}
            onClick={() => handleArrowClick("right")}
          >
            {">>"}
          </span>
        </div>
        <ArticleList questionCategory={questionCategory} />
      </div>
      <NavDots
        searchCategories={searchCategories}
        questionCategory={questionCategory}
        setQuestionCategory={setQuestionCategory}
      />
      {session?.user?.id != null || <HowItWorks />}
    </div>
  )
}

const Home = () => {
  return (
    <div className="flex min-h-screen flex-col">
      <Head>
        <SocialMetadata />
      </Head>
      <Navbar />
      <main className="flex flex-grow flex-col items-center bg-white dark:bg-gray-darkest">
        <UserInfo />
      </main>
    </div>
  )
}

Home.getLayout = (page) => <Layout title="PostReview">{page}</Layout>

export default Home
