import type { NextAuthOptions } from "next-auth"
import GoogleProvider from "next-auth/providers/google"
import CredentialsProvider from "next-auth/providers/credentials"
import db from "db"
import { hash as secureHash, verify as secureVerify, VALID_NEEDS_REHASH } from "src/server/secure-password"

export const authOptions: NextAuthOptions = {
  pages: {
    signIn: "/login",
    newUser: "/signup",
  },
  callbacks: {
    async jwt({ token, account, user }) {
      if (account) {
        token.id = user.id
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        ;(session.user as any).id = token.id as number
      }
      return session
    },
  },
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null

        const email = credentials.email.toLowerCase().trim()
        const password = credentials.password.trim()

        const user = await db.user.findFirst({ where: { email } })
        if (!user) return null

        try {
          const result = await secureVerify(user.hashedPassword!, password)

          if (result === VALID_NEEDS_REHASH) {
            const improvedHash = await secureHash(password)
            await db.user.update({ where: { id: user.id }, data: { hashedPassword: improvedHash } })
          }
        } catch {
          return null
        }

        return {
          id: user.id,
          email: user.email,
          name: user.displayName || user.handle,
          image: user.icon,
        }
      },
    }),
  ],
}
