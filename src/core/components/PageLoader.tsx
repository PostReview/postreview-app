import postReviewLogoDarkMode from "public/logo-darkmode.png"
import postReviewLogoLightMode from "public/logo-lightmode.png"
import { ThemedImage } from "src/core/components/ThemedImage"

export const PageLoader = () => {
  return (
    <div className="flex min-h-[60vh] w-full flex-grow flex-col items-center justify-center">
      <div className="animate-[ping_5s_infinite]">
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
  )
}
