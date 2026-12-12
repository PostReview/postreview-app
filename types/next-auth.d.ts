import "next-auth"
import type { Role } from "@prisma/client"

declare module "next-auth" {
  interface Session {
    user: {
      id: number
      role: Role
      name?: string | null
      email?: string | null
      image?: string | null
    }
  }

  interface User {
    id: number
    role?: Role
    name?: string | null
    email?: string | null
    image?: string | null
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: number
    role?: Role
  }
}
