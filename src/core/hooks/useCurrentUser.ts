import { trpc } from "src/utils/trpc"

export const useCurrentUser = () => {
  const { data: user } = trpc.user.getCurrentUser.useQuery(undefined, { retry: 3 })
  return user ?? null
}
