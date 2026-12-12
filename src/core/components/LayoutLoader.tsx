import { Suspense } from "react"
import { PageLoader } from "src/core/components/PageLoader"

const LayoutLoader = ({ children }) => {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white dark:bg-gray-darkest">
          <PageLoader />
        </div>
      }
    >
      {children}
    </Suspense>
  )
}

export default LayoutLoader
