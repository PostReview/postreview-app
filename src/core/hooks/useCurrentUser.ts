import { trpc } from "src/utils/trpc"

export const useCurrentUser = () => {
  const { data: user } = trpc.user.getCurrentUser.useQuery()
  return user ?? null
}
