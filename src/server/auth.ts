import type { NextAuthOptions } from "next-auth"
import CredentialsProvider from "next-auth/providers/credentials"
import db from "db"
import { hash as secureHash, verify as secureVerify, VALID_NEEDS_REHASH } from "src/server/secure-password"
import { checkRateLimit, getClientIp } from "src/server/rateLimit"

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7,
  },
  pages: {
    signIn: "/login",
    newUser: "/signup",
  },
  callbacks: {
    async jwt({ token, account, user }) {
      if (account && user) {
        token.id = Number(user.id)
        token.role = user.role
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as number
        session.user.role = token.role ?? "USER"
      }
      return session
    },
  },
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) return null

        const email = credentials.email.toLowerCase().trim()
        const password = credentials.password.trim()

        const ip = getClientIp(req?.headers)
        const ipAllowed = checkRateLimit({
          key: `login-ip:${ip ?? "unknown"}`,
          limit: 40,
          windowMs: 60_000,
        }).allowed
        const credentialsAllowed = checkRateLimit({
          key: `login:${ip ?? "unknown"}:${email}`,
          limit: 10,
          windowMs: 60_000,
        }).allowed
        if (!ipAllowed || !credentialsAllowed) return null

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
          role: user.role,
        }
      },
    }),
  ],
}
