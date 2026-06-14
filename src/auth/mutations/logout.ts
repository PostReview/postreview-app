import { Ctx } from "@blitzjs/rpc"

export default async function logout(_: any, ctx: Ctx) {
  return await ctx.session.$revoke()
}
