import { createNextApiHandler } from "@trpc/server/adapters/next"
import { appRouter } from "src/server/routers/_app"
import { createContext } from "src/server/trpc"

export default createNextApiHandler({
  router: appRouter,
  createContext,
})
