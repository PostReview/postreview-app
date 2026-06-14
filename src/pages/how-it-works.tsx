import Head from "next/head";
import { BlitzPage } from "@blitzjs/next";
import Navbar from "src/core/components/Navbar"
import { HowItWorks } from "src/core/components/HowItWorks"
import Layout from "src/core/layouts/Layout"
import { SocialMetadata } from "src/core/components/SocialMetadata"

const pageTitle = "How it works | PostReview"

const HowItWorksPage: BlitzPage = () => {
  return (
    <div className="flex flex-col min-h-screen">
      <Head>
        <SocialMetadata title={pageTitle} />
      </Head>
      <Navbar />
      <main className="flex-grow flex flex-col items-center bg-white dark:bg-gray-darkest">
        <HowItWorks />
      </main>
    </div>
  )
}

HowItWorksPage.getLayout = (page) => <Layout title={pageTitle}>{page}</Layout>

export default HowItWorksPage
