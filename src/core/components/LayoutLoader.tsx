import { Suspense } from "react"
import postReviewLogoDarkMode from "public/logo-darkmode.png"
import postReviewLogoLightMode from "public/logo-lightmode.png"
import { ThemedImage } from "src/core/components/ThemedImage"

const LayoutLoader = ({ children }) => {
  return (
    <Suspense
      fallback={
        <>
          <div className="min-h-screen bg-white dark:bg-gray-darkest">
            <div className="flex flex-col items-center">
              <div className="my-96 animate-[ping_5s_infinite]">
                <ThemedImage
                  light={postReviewLogoLightMode}
                  dark={postReviewLogoDarkMode}
                  alt="An image of a magnifying glass wearing a fedora hat"
                  width={50}
                  height={50}
                  sizes="50px"
                  priority
                />
              </div>
            </div>
          </div>
        </>
      }
    >
      {children}
    </Suspense>
  )
}

export default LayoutLoader
