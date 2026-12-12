import { router } from "src/server/trpc"
import { authRouter } from "./auth"
import { userRouter } from "./user"
import { articleRouter } from "./article"
import { reviewRouter } from "./review"
import { searchRouter } from "./search"

export const appRouter = router({
  auth: authRouter,
  user: userRouter,
  article: articleRouter,
  review: reviewRouter,
  search: searchRouter,
})

export type AppRouter = typeof appRouter
