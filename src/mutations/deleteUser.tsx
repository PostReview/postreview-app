import db from "db"
import { Ctx } from "@blitzjs/rpc";
import algoliasearch from "algoliasearch"
import { AuthorizationError } from "@blitzjs/auth"

// Initialize Algolia
const client = algoliasearch(process.env.ALGOLIA_APP_ID!, process.env.ALGOLIA_API_ADMIN_KEY!)
const index = client.initIndex(`${process.env.ALGOLIA_PREFIX}_users`)

export default async function deleteUser(currentUserId, ctx: Ctx) {
  ctx.session.$authorize()

  if (!ctx.session.userId) {
    throw new AuthorizationError()
  }

  const result = await db.user.delete({ where: { id: currentUserId } })

  // Update Algolia
  await index.deleteObject(currentUserId)

  return result
}
