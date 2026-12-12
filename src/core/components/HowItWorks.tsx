import postReviewLogoDarkMode from "public/logo-darkmode.png"
import postReviewLogoLightMode from "public/logo-lightmode.png"
import reviewIconDarkMode from "public/review-icon-darkmode.png"
import reviewIconLightMode from "public/review-icon-lightmode.png"
import submitIconDarkMode from "public/submit-icon-darkmode.png"
import submitIconLightMode from "public/submit-icon-lightmode.png"
import { ThemedImage } from "src/core/components/ThemedImage"

export const HowItWorks = () => {
  return (
    <div id="how-it-works-container" className="flex min-h-screen flex-col p-8">
      <div className="my-6 text-center text-4xl font-bold text-gray-darkest dark:text-white">
        How PostReview works
      </div>
      <div className="text-center text-3xl font-semibold text-green">
        Share what you think in 3 simple steps
      </div>
      <div id="steps-container" className="flex flex-col items-center">
        <div id="step-1" className="mt-16 mb-2 w-52">
          <ThemedImage
            light={postReviewLogoLightMode}
            dark={postReviewLogoDarkMode}
            sizes="208px"
            alt="An image of a magnifying glass wearing a fedora hat"
          />
          <div className="mb-1 text-3xl font-bold text-gray-darkest dark:text-white">1. Search</div>
          <div className="mb-3 text-xl text-gray-darkest dark:text-white">
            Search an article you want to review
          </div>
        </div>
        <div id="step-2" className="mt-24 mb-2 w-52">
          <ThemedImage
            light={reviewIconLightMode}
            dark={reviewIconDarkMode}
            sizes="208px"
            alt="A picture of a hand pointing at the middle of five stars"
          />
          <div>
            <div className="mb-1 text-3xl font-bold text-gray-darkest dark:text-white">
              2. Review
            </div>
            <div className="mb-3 text-xl text-gray-darkest dark:text-white">
              Tell us what you think by inputting your review
            </div>
          </div>
        </div>
        <div id="step-3" className="mt-24 mb-2 w-52">
          <ThemedImage
            light={submitIconLightMode}
            dark={submitIconDarkMode}
            sizes="208px"
            alt="A picture of a rectangle button. Inside the rectangle button is an arrow pointer in between a line on the left and two dots on the right"
          />
          <div>
            <div className="mb-1 text-3xl font-bold text-gray-darkest dark:text-white">
              3. Submit
            </div>
            <div className="mb-3 text-xl text-gray-darkest dark:text-white">
              Click submit and we will add your review instantly
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
